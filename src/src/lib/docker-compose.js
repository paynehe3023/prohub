// docker run 命令 → docker-compose.yml（纯前端，支持常用参数）
function tokenize(input) {
  const tokens = [];
  let cur = '', quote = null;
  const s = input.replace(/\\\r?\n/g, ' ');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      if (ch === quote) quote = null;
      else if (ch === '\\' && quote === '"' && i + 1 < s.length) cur += s[++i];
      else cur += ch;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (/\s/.test(ch)) { if (cur) { tokens.push(cur); cur = ''; } }
    else if (ch === '\\' && i + 1 < s.length) cur += s[++i];
    else cur += ch;
  }
  if (cur) tokens.push(cur);
  return tokens;
}

const VALUE_FLAGS = {
  '--name': 'container_name', '-p': 'ports', '--publish': 'ports',
  '-v': 'volumes', '--volume': 'volumes', '-e': 'environment', '--env': 'environment',
  '--env-file': 'env_file', '--restart': 'restart', '--network': 'network_mode',
  '--net': 'network_mode', '-w': 'working_dir', '--workdir': 'working_dir',
  '-u': 'user', '--user': 'user', '--hostname': 'hostname',
  '--add-host': 'extra_hosts', '--cap-add': 'cap_add', '--cap-drop': 'cap_drop',
  '--device': 'devices', '--label': 'labels', '-l': 'labels',
  '--entrypoint': 'entrypoint', '--memory': 'mem_limit', '-m': 'mem_limit',
  '--cpus': 'cpus', '--dns': 'dns', '--tmpfs': 'tmpfs', '--mount': 'volumes',
  '--log-driver': 'log_driver', '--stop-timeout': 'stop_grace_period',
};
const LIST_KEYS = new Set(['ports', 'volumes', 'environment', 'env_file', 'extra_hosts', 'cap_add', 'cap_drop', 'devices', 'labels', 'dns', 'tmpfs']);
const BOOL_FLAGS = {
  '--privileged': ['privileged', true], '--read-only': ['read_only', true],
  '-i': ['stdin_open', true], '--interactive': ['stdin_open', true],
  '-t': ['tty', true], '--tty': ['tty', true],
};

function yamlScalar(v) {
  const s = String(v);
  if (typeof v === 'boolean') return String(v);
  if (/^\d+:\d+/.test(s)) return JSON.stringify(s); // 端口映射加引号防 YAML 六十进制解析
  if (/^[A-Za-z0-9_.\/@:=+,-]+$/.test(s) && !/^(true|false|null|yes|no|on|off)$/i.test(s) && !/^\d+(\.\d+)?$/.test(s)) return s;
  return JSON.stringify(s);
}

export function dockerRunToCompose(input) {
  const warnings = [];
  let tokens = tokenize(input.trim());
  if (tokens[0] === 'sudo') tokens = tokens.slice(1);
  if (tokens[0] === 'docker' && tokens[1] === 'run') tokens = tokens.slice(2);
  else if (tokens[0] === 'docker') throw new Error('只支持 docker run 命令');
  if (!tokens.length) throw new Error('请粘贴 docker run 命令');

  const svc = {};
  let image = '', command = [];
  for (let i = 0; i < tokens.length; i++) {
    let tok = tokens[i];
    if (image) { command.push(tok); continue; }
    if (!tok.startsWith('-')) { image = tok; continue; }
    let inlineVal = null;
    if (tok.includes('=') && tok.startsWith('--')) { const j = tok.indexOf('='); inlineVal = tok.slice(j + 1); tok = tok.slice(0, j); }
    if (tok === '-d' || tok === '--detach') continue;
    if (tok === '--rm') { warnings.push('--rm 在 compose 里无对应项，已忽略（可用 docker compose down 清理）'); continue; }
    if (/^-[dit]+$/.test(tok)) { // 组合短参数如 -dit
      if (tok.includes('i')) svc.stdin_open = true;
      if (tok.includes('t')) svc.tty = true;
      continue;
    }
    if (BOOL_FLAGS[tok]) { svc[BOOL_FLAGS[tok][0]] = BOOL_FLAGS[tok][1]; continue; }
    const key = VALUE_FLAGS[tok];
    if (key) {
      const val = inlineVal ?? tokens[++i];
      if (val === undefined) throw new Error(`参数 ${tok} 缺少值`);
      if (key === 'volumes' && tok === '--mount') {
        const m = Object.fromEntries(val.split(',').map((p) => { const j = p.indexOf('='); return j > 0 ? [p.slice(0, j), p.slice(j + 1)] : [p, true]; }));
        const src = m.source || m.src, dst = m.target || m.dst || m.destination;
        if (src && dst) (svc.volumes ||= []).push(`${src}:${dst}${m.readonly ? ':ro' : ''}`);
        else warnings.push(`--mount ${val} 无法解析，已跳过`);
      } else if (LIST_KEYS.has(key)) (svc[key] ||= []).push(val);
      else svc[key] = val;
      continue;
    }
    warnings.push(`未识别参数 ${tok}，已跳过，请手动核对`);
    // 猜测它带值时一并跳过，避免把值误认成镜像名
    if (inlineVal === null && tokens[i + 1] && !tokens[i + 1].startsWith('-') && !tokens[i + 1].includes(':') && !tokens[i + 1].includes('/')) i++;
  }
  if (!image) throw new Error('没找到镜像名，检查命令是否完整');

  const name = (svc.container_name || image.split('/').pop().split(':')[0] || 'app').replace(/[^A-Za-z0-9_-]/g, '-');
  const lines = ['services:', `  ${name}:`, `    image: ${yamlScalar(image)}`];
  const order = ['container_name', 'restart', 'ports', 'volumes', 'environment', 'env_file', 'network_mode', 'extra_hosts', 'dns', 'hostname', 'user', 'working_dir', 'entrypoint', 'labels', 'cap_add', 'cap_drop', 'devices', 'tmpfs', 'privileged', 'read_only', 'stdin_open', 'tty', 'mem_limit', 'cpus', 'log_driver', 'stop_grace_period'];
  for (const key of order) {
    if (svc[key] === undefined) continue;
    if (Array.isArray(svc[key])) {
      lines.push(`    ${key}:`);
      for (const v of svc[key]) lines.push(`      - ${yamlScalar(v)}`);
    } else lines.push(`    ${key}: ${yamlScalar(svc[key])}`);
  }
  if (command.length) lines.push(`    command: ${command.map(yamlScalar).join(' ')}`);
  return { yaml: lines.join('\n') + '\n', warnings, serviceName: name };
}
