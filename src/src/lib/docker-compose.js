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
  '--env-file': 'env_file', '--restart': 'restart',
  '-w': 'working_dir', '--workdir': 'working_dir',
  '-u': 'user', '--user': 'user', '--hostname': 'hostname',
  '--add-host': 'extra_hosts', '--cap-add': 'cap_add', '--cap-drop': 'cap_drop',
  '--device': 'devices', '--label': 'labels', '-l': 'labels',
  '--entrypoint': 'entrypoint', '--memory': 'mem_limit', '-m': 'mem_limit',
  '--cpus': 'cpus', '--dns': 'dns', '--tmpfs': 'tmpfs', '--mount': 'volumes',
  '--stop-timeout': 'stop_grace_period', '--platform': 'platform',
  '--runtime': 'runtime', '--mac-address': 'mac_address', '--expose': 'expose',
  '--pull': 'pull_policy', '--domainname': 'domainname', '--ipc': 'ipc',
  '--pid': 'pid', '--cgroup': 'cgroup', '--uts': 'uts', '--userns': 'userns_mode',
  '--stop-signal': 'stop_signal', '--sysctl': 'sysctls', '--ulimit': 'ulimits',
  '--group-add': 'group_add', '--volumes-from': 'volumes_from', '--link': 'links',
};
const LIST_KEYS = new Set(['ports', 'volumes', 'environment', 'env_file', 'extra_hosts', 'cap_add', 'cap_drop', 'devices', 'labels', 'dns', 'tmpfs', 'expose', 'sysctls', 'ulimits', 'group_add', 'volumes_from', 'links']);
// 已知带值但 compose 无直接对应/结构复杂：消费掉值并警告，绝不把值误认成镜像
const KNOWN_VALUE_ONLY = new Set(['--gpus', '--ip', '--ip6', '--cgroupns', '--device-cgroup-rule', '--blkio-weight', '--cpu-period', '--cpu-quota', '--cpu-shares', '-c', '--cpuset-cpus', '--cpuset-mems', '--memory-reservation', '--memory-swap', '--memory-swappiness', '--kernel-memory', '--oom-score-adj', '--pids-limit', '--security-opt', '--storage-opt', '--dns-opt', '--dns-search', '--add-host-gateway', '--cidfile', '--detach-keys', '--env-file-host', '--health-cmd', '--health-interval', '--health-timeout', '--health-retries', '--health-start-period', '--log-opt']);
const BOOL_FLAGS = {
  '--privileged': ['privileged', true], '--read-only': ['read_only', true],
  '-i': ['stdin_open', true], '--interactive': ['stdin_open', true],
  '-t': ['tty', true], '--tty': ['tty', true],
  '--init': ['init', true],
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
  if ((tokens[0] === 'docker' || tokens[0] === 'podman') && tokens[1] === 'run') tokens = tokens.slice(2);
  else if (tokens[0] === 'docker' || tokens[0] === 'podman') throw new Error('只支持 docker run / podman run 命令');
  else if (tokens.length && !tokens[0].startsWith('-')) throw new Error('请粘贴完整的 docker run 命令（以 docker run 开头），只贴镜像名无法转换');
  if (!tokens.length) throw new Error('请粘贴 docker run 命令');

  const svc = {};
  let image = '', command = [];
  for (let i = 0; i < tokens.length; i++) {
    let tok = tokens[i];
    if (image) { command.push(tok); continue; }
    if (!tok.startsWith('-')) { image = tok; continue; }
    let inlineVal = null;
    if (tok.includes('=') && tok.startsWith('--')) { const j = tok.indexOf('='); inlineVal = tok.slice(j + 1); tok = tok.slice(0, j); }
    else if (/^-[pveulmw].+/.test(tok)) { inlineVal = tok.slice(2); tok = tok.slice(0, 2); }
    if (tok === '-d' || tok === '--detach') continue;
    if (tok === '--rm') { warnings.push('--rm 在 compose 里无对应项，已忽略（可用 docker compose down 清理）'); continue; }
    if (tok === '-P' || tok === '--publish-all') { warnings.push('-P/--publish-all（随机映射全部暴露端口）在 compose 里无对应项，已忽略，请手动写 ports'); continue; }
    if (/^-[dit]+$/.test(tok)) { // 组合短参数如 -dit
      if (tok.includes('i')) svc.stdin_open = true;
      if (tok.includes('t')) svc.tty = true;
      continue;
    }
    if (BOOL_FLAGS[tok]) { svc[BOOL_FLAGS[tok][0]] = BOOL_FLAGS[tok][1]; continue; }
    if (tok === '--network' || tok === '--net') {
      const val = inlineVal ?? tokens[++i];
      if (val === undefined) throw new Error(`参数 ${tok} 缺少值`);
      if (val === 'host' || val === 'none' || val.startsWith('container:') || val.startsWith('service:')) svc.network_mode = val;
      else if (val === 'bridge' || val === 'default') warnings.push(`--network ${val} 是默认网络，compose 无需声明，已忽略`);
      else { (svc.networks ||= []).push(val); (svc._externalNetworks ||= new Set()).add(val); }
      continue;
    }
    if (tok === '--log-driver' || tok === '--log-opt') {
      const val = inlineVal ?? tokens[++i];
      if (val === undefined) throw new Error(`参数 ${tok} 缺少值`);
      svc.logging ||= {};
      if (tok === '--log-driver') svc.logging.driver = val;
      else { const j = val.indexOf('='); (svc.logging.options ||= {})[j > 0 ? val.slice(0, j) : val] = j > 0 ? val.slice(j + 1) : ''; }
      continue;
    }
    if (tok.startsWith('--health-')) {
      const val = inlineVal ?? tokens[++i];
      if (val === undefined) throw new Error(`参数 ${tok} 缺少值`);
      const map = { '--health-cmd': 'test', '--health-interval': 'interval', '--health-timeout': 'timeout', '--health-retries': 'retries', '--health-start-period': 'start_period' };
      if (!map[tok]) { warnings.push(`未识别的健康检查参数 ${tok} ${val}，已跳过`); continue; }
      svc.healthcheck ||= {};
      svc.healthcheck[map[tok]] = tok === '--health-cmd' ? ['CMD-SHELL', val] : (tok === '--health-retries' ? Number(val) || val : val);
      continue;
    }
    if (KNOWN_VALUE_ONLY.has(tok)) {
      const val = inlineVal ?? tokens[++i];
      if (val === undefined) throw new Error(`参数 ${tok} 缺少值`);
      warnings.push(`参数 ${tok} ${val} 已识别，但 compose 无直接对应项或结构复杂，未自动转换，请手动处理`);
      continue;
    }
    const key = VALUE_FLAGS[tok];
    if (key) {
      const val = inlineVal ?? tokens[++i];
      if (val === undefined) throw new Error(`参数 ${tok} 缺少值`);
      if (key === 'volumes' && tok === '--mount') {
        const m = Object.fromEntries(val.split(',').map((p) => { const j = p.indexOf('='); return j > 0 ? [p.slice(0, j), p.slice(j + 1)] : [p, true]; }));
        const src = m.source || m.src, dst = m.target || m.dst || m.destination;
        if (src && dst) (svc.volumes ||= []).push(`${src}:${dst}${m.readonly ? ':ro' : ''}`);
        else warnings.push(`--mount ${val} 无法解析，已跳过`);
      } else if (LIST_KEYS.has(key)) {
        let v = val;
        if (v.includes('$(')) warnings.push(`${tok} 的值含 $(...) shell 命令替换，compose 不会执行，请先手动展开为实际路径/值`);
        if (key === 'environment' || key === 'volumes') v = v.replace(/\$/g, '$$$$');
        (svc[key] ||= []).push(v);
      }
      else svc[key] = val;
      continue;
    }
    warnings.push(`未识别参数 ${tok}，已跳过。若它带值，其后的「${tokens[i + 1] || ''}」会被当作镜像名，转换结果可能错误，请手动核对`);
  }
  if (!image) throw new Error('没找到镜像名，检查命令是否完整');

  const name = (svc.container_name || image.split('/').pop().split(':')[0] || 'app').replace(/[^A-Za-z0-9_-]/g, '-');
  const lines = ['services:', `  ${name}:`, `    image: ${yamlScalar(image)}`];
  const order = ['container_name', 'platform', 'restart', 'ports', 'expose', 'volumes', 'volumes_from', 'environment', 'env_file', 'network_mode', 'networks', 'extra_hosts', 'dns', 'hostname', 'domainname', 'mac_address', 'user', 'working_dir', 'entrypoint', 'labels', 'cap_add', 'cap_drop', 'devices', 'tmpfs', 'sysctls', 'ulimits', 'group_add', 'links', 'privileged', 'read_only', 'stdin_open', 'tty', 'init', 'mem_limit', 'cpus', 'runtime', 'ipc', 'pid', 'cgroup', 'uts', 'userns_mode', 'pull_policy', 'stop_signal', 'stop_grace_period'];
  for (const key of order) {
    if (svc[key] === undefined) continue;
    if (Array.isArray(svc[key])) {
      lines.push(`    ${key}:`);
      for (const v of svc[key]) lines.push(`      - ${yamlScalar(v)}`);
    } else lines.push(`    ${key}: ${yamlScalar(svc[key])}`);
  }
  if (svc.logging) {
    lines.push('    logging:');
    if (svc.logging.driver) lines.push(`      driver: ${yamlScalar(svc.logging.driver)}`);
    if (svc.logging.options) {
      lines.push('      options:');
      for (const [k, v] of Object.entries(svc.logging.options)) lines.push(`        ${k}: ${yamlScalar(v)}`);
    }
  }
  if (svc.healthcheck) {
    lines.push('    healthcheck:');
    for (const [k, v] of Object.entries(svc.healthcheck)) {
      lines.push(Array.isArray(v) ? `      ${k}: [${v.map(yamlScalar).join(', ')}]` : `      ${k}: ${yamlScalar(v)}`);
    }
  }
  if (command.length) {
    if (command.some((c) => c.includes('$'))) warnings.push('command 里含 $ 变量，compose 会做变量插值，已转义为 $$ 表示字面量；若本意是引用宿主机变量，请改回单 $');
    lines.push(`    command: ${command.map((c) => yamlScalar(c.replace(/\$/g, '$$$$'))).join(' ')}`);
  }
  if (svc._externalNetworks?.size) {
    lines.push('networks:');
    for (const n of svc._externalNetworks) lines.push(`  ${n}:`, '    external: true');
  }
  return { yaml: lines.join('\n') + '\n', warnings, serviceName: name };
}
