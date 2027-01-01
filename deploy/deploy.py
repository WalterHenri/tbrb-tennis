#!/usr/bin/env python3
"""Deploy TBRB Tennis (The Best Rooster Brazil) to a Linux server via SSH/SFTP (paramiko)
and optionally prune legacy Mario Tennis deployment cleanly.

Usage (CI/CD with SSH key + strict known_hosts):
  python deploy/deploy.py --host rcmanejo.com --user root --key-file ~/.ssh/id_ed25519 --known-hosts ~/.ssh/known_hosts --skip-prune

Usage (env vars in GitHub Actions):
  DEPLOY_HOST=... DEPLOY_USER=root DEPLOY_SSH_KEY=... DEPLOY_KNOWN_HOSTS=... python deploy/deploy.py --skip-prune

Usage (legacy password fallback):
  python deploy/deploy.py --host rcmanejo.com --user root --password <pw> --domain rcmanejo.com --nginx-file /etc/nginx/sites-available/rcmanejo
"""
import argparse
import io
import os
import posixpath
import sys
import tarfile
import tempfile
import time
import paramiko

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
EXCLUDE_DIRS = {'node_modules', '.git', '__pycache__', '.vscode', 'docs', '.github', '.agents'}


def load_private_key(key_file='', key_str='', passphrase=None):
    key_classes = (paramiko.Ed25519Key, paramiko.RSAKey, paramiko.ECDSAKey)
    last_err = None

    if key_file:
        expanded = os.path.expanduser(key_file)
        if not os.path.isfile(expanded):
            raise FileNotFoundError(f'SSH private key file not found: {expanded}')
        for cls in key_classes:
            try:
                return cls.from_private_key_file(expanded, password=passphrase)
            except paramiko.SSHException as exc:
                last_err = exc
        raise RuntimeError(f'Unable to parse SSH private key file "{expanded}": {last_err}')

    if key_str:
        normalized = key_str.replace('\\n', '\n') if ('\\n' in key_str and '\n' not in key_str) else key_str
        normalized = normalized.strip() + '\n'
        for cls in key_classes:
            try:
                return cls.from_private_key(io.StringIO(normalized), password=passphrase)
            except paramiko.SSHException as exc:
                last_err = exc
        raise RuntimeError(f'Unable to parse DEPLOY_SSH_KEY string: {last_err}')

    return None


def configure_host_keys(ssh, known_hosts_file='', known_hosts_str=''):
    if known_hosts_file:
        expanded = os.path.expanduser(known_hosts_file)
        if not os.path.isfile(expanded):
            raise FileNotFoundError(f'known_hosts file not found: {expanded}')
        ssh.load_host_keys(expanded)
        if len(ssh.get_host_keys()) == 0:
            raise RuntimeError(f'No valid host keys found in {expanded}')
        ssh.set_missing_host_key_policy(paramiko.RejectPolicy())
        print(f'Strict host key verification enabled via file ({len(ssh.get_host_keys())} host entries).')
        return

    if known_hosts_str and known_hosts_str.strip():
        with tempfile.TemporaryDirectory() as kh_tmp:
            kh_path = os.path.join(kh_tmp, 'known_hosts')
            with open(kh_path, 'w', encoding='utf-8') as f:
                f.write(known_hosts_str.strip() + '\n')
            ssh.load_host_keys(kh_path)
        if len(ssh.get_host_keys()) == 0:
            raise RuntimeError('No valid host keys parsed from DEPLOY_KNOWN_HOSTS')
        ssh.set_missing_host_key_policy(paramiko.RejectPolicy())
        print(f'Strict host key verification enabled via DEPLOY_KNOWN_HOSTS ({len(ssh.get_host_keys())} host entries).')
        return

    print('WARNING: No --known-hosts / DEPLOY_KNOWN_HOSTS provided; falling back to AutoAddPolicy().', file=sys.stderr)
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())


def run_remote(ssh, cmd, check=True):
    print(f'$ {cmd}')
    _, stdout, stderr = ssh.exec_command(cmd)
    exit_code = stdout.channel.recv_exit_status()
    out = stdout.read().decode('utf-8', errors='replace').strip()
    err = stderr.read().decode('utf-8', errors='replace').strip()
    if out:
        print(out)
    if err:
        print(err, file=sys.stderr)
    if check and exit_code != 0:
        raise RuntimeError(f'Remote command failed ({exit_code}): {cmd}')
    return exit_code, out, err


def create_bundle(tar_path):
    with tarfile.open(tar_path, 'w:gz') as tar:
        for dirpath, dirnames, filenames in os.walk(ROOT_DIR):
            dirnames[:] = sorted(d for d in dirnames if d not in EXCLUDE_DIRS)
            for fname in sorted(filenames):
                full = os.path.join(dirpath, fname)
                rel = os.path.relpath(full, ROOT_DIR).replace('\\', '/')
                tar.add(full, arcname=rel)
    size_mb = os.path.getsize(tar_path) / (1024 * 1024)
    print(f'Created deployment bundle: {tar_path} ({size_mb:.2f} MB)')


def prune_mariotenis(ssh, nginx_file=''):
    print('\n=== Pruning legacy Mario Tennis deployment ===')
    run_remote(
        ssh,
        'systemctl stop mariotenis 2>/dev/null || true; '
        'systemctl disable mariotenis 2>/dev/null || true; '
        'rm -f /etc/systemd/system/mariotenis.service /etc/nginx/snippets/mariotenis.conf /tmp/mariotenis.tar.gz; '
        'rm -rf /opt/mariotenis; '
        'systemctl daemon-reload',
        check=False,
    )
    py_clean = f"""python3 - <<'PY'
import glob, os, shutil, time

explicit = {nginx_file!r}
targets = [explicit] if (explicit and os.path.isfile(explicit)) else (
    glob.glob('/etc/nginx/sites-available/*') + glob.glob('/etc/nginx/conf.d/*.conf')
)
for path in targets:
    if not os.path.isfile(path) or '.bak.' in path:
        continue
    text = open(path, 'r', encoding='utf-8', errors='replace').read()
    if 'mariotenis.conf' not in text:
        continue
    backup = f'{{path}}.bak.prune.{{int(time.time())}}'
    shutil.copy2(path, backup)
    new_lines = [ln for ln in text.splitlines(True) if 'mariotenis.conf' not in ln]
    open(path, 'w', encoding='utf-8').writelines(new_lines)
    print('Removed mariotenis include from:', path, '(backup:', backup, ')')
PY"""
    run_remote(ssh, py_clean)


def inject_nginx(ssh, domain, nginx_file=''):
    snippet_remote = '/etc/nginx/snippets/tbrb.conf'
    run_remote(ssh, 'mkdir -p /etc/nginx/snippets')
    run_remote(ssh, f'cp /opt/tbrb/deploy/nginx-tbrb.conf {snippet_remote}')

    py_patch = f"""python3 - <<'PY'
import glob, os, re, shutil, time

domain = {domain!r}
explicit = {nginx_file!r}
include_line = '    include /etc/nginx/snippets/tbrb.conf;'

if explicit and os.path.isfile(explicit):
    real_target = os.path.realpath(explicit)
else:
    candidates = sorted(glob.glob('/etc/nginx/sites-enabled/*') + glob.glob('/etc/nginx/conf.d/*.conf'))
    ordered = [c for c in candidates if os.path.basename(c) != 'default'] + [c for c in candidates if os.path.basename(c) == 'default']
    target = None
    for path in ordered:
        if os.path.isdir(path):
            continue
        text = open(path, 'r', encoding='utf-8', errors='replace').read()
        if domain and re.search(rf'^\\s*server_name\\s+[^#;]*\\b{{re.escape(domain)}}\\b', text, re.M):
            target = path
            break
    if not target and ordered:
        target = ordered[0]
    if not target:
        raise SystemExit('No nginx site config found')
    real_target = os.path.realpath(target)

text = open(real_target, 'r', encoding='utf-8').read()
if '/etc/nginx/snippets/tbrb.conf' in text:
    print('Nginx config already includes tbrb.conf:', real_target)
else:
    backup = f'{{real_target}}.bak.{{int(time.time())}}'
    shutil.copy2(real_target, backup)
    print('Backed up nginx config to:', backup)
    lines = text.splitlines(True)
    inserted = False
    in_443 = False
    in_domain_block = False
    for idx, line in enumerate(lines):
        if re.match(r'^\\s*server\\s*\\{{', line):
            in_443 = False
            in_domain_block = False
        if 'listen 443' in line or 'listen [::]:443' in line:
            in_443 = True
        if domain and re.search(rf'^\\s*server_name\\s+{{re.escape(domain)}}[;\\s]', line):
            in_domain_block = True
        if in_443 and in_domain_block and re.match(r'^\\s*location\\s+/\\s*\\{{', line):
            lines.insert(idx, include_line + '\\n\\n')
            inserted = True
            break
    if not inserted:
        in_443 = False
        for idx, line in enumerate(lines):
            if 'listen 443' in line or 'listen [::]:443' in line:
                in_443 = True
            if in_443 and re.match(r'^\\s*location\\s+/\\s*\\{{', line):
                lines.insert(idx, include_line + '\\n\\n')
                inserted = True
                break
    if not inserted:
        raise SystemExit(f'Could not locate location / block in {{real_target}}')
    open(real_target, 'w', encoding='utf-8').writelines(lines)
    print('Patched nginx config:', real_target)
PY"""
    run_remote(ssh, py_patch)
    run_remote(ssh, 'nginx -t && systemctl reload nginx')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--host', default=os.environ.get('DEPLOY_HOST') or '')
    parser.add_argument('--port', type=int, default=int(os.environ.get('DEPLOY_PORT') or '22'))
    parser.add_argument('--user', default=os.environ.get('DEPLOY_USER') or 'root')
    parser.add_argument('--password', default=os.environ.get('DEPLOY_PASS') or '')
    parser.add_argument('--key-file', default=os.environ.get('DEPLOY_SSH_KEY_FILE') or '')
    parser.add_argument('--known-hosts', default=os.environ.get('DEPLOY_KNOWN_HOSTS_FILE') or '')
    parser.add_argument('--domain', default=os.environ.get('DEPLOY_DOMAIN') or '')
    parser.add_argument('--nginx-file', default=os.environ.get('DEPLOY_NGINX_FILE') or '')
    parser.add_argument('--skip-prune', action='store_true')
    args = parser.parse_args()

    ssh_key_env = os.environ.get('DEPLOY_SSH_KEY') or ''
    known_hosts_env = os.environ.get('DEPLOY_KNOWN_HOSTS') or ''
    key_passphrase = os.environ.get('DEPLOY_SSH_KEY_PASSPHRASE') or None

    if not args.host:
        print('Missing --host (or DEPLOY_HOST).', file=sys.stderr)
        sys.exit(2)

    pkey = load_private_key(
        key_file=args.key_file,
        key_str=ssh_key_env if not args.key_file else '',
        passphrase=key_passphrase,
    )
    if pkey is None and not args.password:
        print(
            'Missing SSH credentials: provide --key-file (DEPLOY_SSH_KEY_FILE), '
            'DEPLOY_SSH_KEY env var, or --password (DEPLOY_PASS).',
            file=sys.stderr,
        )
        sys.exit(2)

    domain = args.domain or args.host

    with tempfile.TemporaryDirectory() as tmpdir:
        tar_path = os.path.join(tmpdir, 'tbrb-tennis.tar.gz')
        create_bundle(tar_path)

        ssh = paramiko.SSHClient()
        configure_host_keys(
            ssh,
            known_hosts_file=args.known_hosts,
            known_hosts_str=known_hosts_env if not args.known_hosts else '',
        )
        print(f'Connecting to {args.user}@{args.host}:{args.port}...')
        connect_kwargs = {
            'hostname': args.host,
            'port': args.port,
            'username': args.user,
            'look_for_keys': False,
            'allow_agent': False,
            'timeout': 20,
        }
        if pkey is not None:
            connect_kwargs['pkey'] = pkey
        if args.password:
            connect_kwargs['password'] = args.password

        ssh.connect(**connect_kwargs)
        try:
            if not args.skip_prune:
                prune_mariotenis(ssh, args.nginx_file)

            _, node_bin, _ = run_remote(
                ssh,
                'if [ -x /opt/node20/bin/node ]; then echo /opt/node20/bin/node; else which node 2>/dev/null || true; fi',
                check=False,
            )
            need_node = True
            if node_bin:
                _, ver_out, _ = run_remote(ssh, f'{node_bin} -v 2>/dev/null || true', check=False)
                if ver_out.startswith('v'):
                    major = int(ver_out[1:].split('.')[0])
                    if major >= 18:
                        need_node = False
            if need_node:
                print('Installing portable Node.js 20 LTS into /opt/node20...')
                run_remote(
                    ssh,
                    'NODE_VER=$(curl -fsSL https://nodejs.org/dist/latest-v20.x/SHASUMS256.txt | grep "linux-x64.tar.xz" | head -n1 | awk \'{print $2}\') && '
                    'curl -fsSL "https://nodejs.org/dist/latest-v20.x/${NODE_VER}" -o /tmp/node20.tar.xz && '
                    'rm -rf /opt/node20 && mkdir -p /opt/node20 && '
                    'tar -xJf /tmp/node20.tar.xz -C /opt/node20 --strip-components=1 && '
                    'rm -f /tmp/node20.tar.xz && PATH="/opt/node20/bin:$PATH" /opt/node20/bin/node -v',
                )
                node_bin = '/opt/node20/bin/node'
            npm_bin = posixpath.join(posixpath.dirname(node_bin), 'npm')

            sftp = ssh.open_sftp()
            remote_tar = '/tmp/tbrb-tennis.tar.gz'
            print(f'Uploading bundle to {remote_tar}...')
            sftp.put(tar_path, remote_tar)
            sftp.close()

            run_remote(
                ssh,
                'rm -rf /opt/tbrb/public && mkdir -p /opt/tbrb && '
                'tar -xzf /tmp/tbrb-tennis.tar.gz -C /opt/tbrb && rm -f /tmp/tbrb-tennis.tar.gz',
            )
            run_remote(
                ssh,
                f'cd /opt/tbrb && export PATH="{posixpath.dirname(node_bin)}:$PATH" && '
                f'if [ -f package-lock.json ]; then {npm_bin} ci --omit=dev --no-audit --no-fund; '
                f'else {npm_bin} install --omit=dev --no-audit --no-fund; fi',
            )

            run_remote(
                ssh,
                f"sed 's|/usr/bin/node|{node_bin}|g' /opt/tbrb/deploy/tbrb.service > /etc/systemd/system/tbrb.service",
            )
            run_remote(ssh, 'systemctl daemon-reload && systemctl enable tbrb && systemctl restart tbrb')

            # Wait briefly for systemd + Express startup, then verify service and health endpoint loudly
            time.sleep(2)
            run_remote(ssh, 'systemctl is-active tbrb')
            run_remote(ssh, 'curl -fsS http://127.0.0.1:3100/tbrb/api/health')

            inject_nginx(ssh, domain, args.nginx_file)
            run_remote(ssh, 'df -h / && ls -la /opt/')
            print(f'\nDeploy TBRB Tennis concluido com sucesso! URL: https://{domain}/tbrb/')
        finally:
            ssh.close()


if __name__ == '__main__':
    main()
