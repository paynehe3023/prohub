// Linux 命令解释器：内置常用命令与参数词典，逐段拆解
const COMMANDS = {
  tar: '打包/解包归档文件', ssh: '远程登录服务器', scp: 'SSH 加密拷贝文件', rsync: '增量同步文件',
  docker: '容器管理', kubectl: 'Kubernetes 集群管理', git: '版本控制', curl: '命令行 HTTP 请求',
  wget: '下载文件', grep: '文本搜索匹配', find: '查找文件', chmod: '修改文件权限', chown: '修改文件属主',
  ps: '查看进程', ss: '查看网络连接/端口', netstat: '查看网络连接/端口', systemctl: 'systemd 服务管理',
  journalctl: '查看 systemd 日志', ip: '网络配置查看/修改', ping: '测试网络连通', dig: 'DNS 查询',
  nslookup: 'DNS 查询', openssl: '证书与加密工具', zip: '压缩为 zip', unzip: '解压 zip',
  dd: '磁盘/文件块级拷贝', mount: '挂载文件系统', df: '查看磁盘空间', du: '查看目录占用',
  kill: '结束进程', ln: '创建链接', sed: '流式文本编辑', awk: '文本列处理', iptables: '防火墙规则',
  ufw: 'Ubuntu 防火墙', apt: 'Debian/Ubuntu 包管理', 'apt-get': 'Debian/Ubuntu 包管理',
  yum: 'RHEL/CentOS 包管理', dnf: 'RHEL/CentOS 包管理', npm: 'Node 包管理', pip: 'Python 包管理',
  ls: '列出文件', cd: '切换目录', cp: '复制文件', mv: '移动/重命名', rm: '删除文件', mkdir: '创建目录',
  cat: '查看文件内容', tail: '查看文件尾部', head: '查看文件头部', less: '分页查看文件',
  top: '实时进程监控', htop: '实时进程监控', free: '查看内存', uname: '系统信息', whoami: '当前用户',
  sudo: '以管理员权限执行', crontab: '定时任务', nginx: 'Nginx 服务管理', mysql: 'MySQL 客户端',
  'redis-cli': 'Redis 客户端', tcpdump: '抓包分析', nmap: '端口扫描', traceroute: '路由追踪',
  sh: 'Shell 解释器（执行脚本/命令）', bash: 'Bash Shell 解释器', zsh: 'Zsh Shell 解释器',
  hostname: '主机名', date: '日期时间', echo: '输出文本', export: '设置环境变量', source: '加载脚本到当前 shell',
  history: '命令历史', alias: '命令别名', which: '查找命令路径', man: '查看手册', touch: '创建空文件/更新时间',
  wc: '统计行数/字数', sort: '排序', uniq: '去重', cut: '截取列', xargs: '把输入转成命令参数',
  tee: '输出同时写文件', nohup: '后台运行不挂断', screen: '终端复用', tmux: '终端复用',
  useradd: '添加用户', passwd: '修改密码', id: '查看用户 ID', groups: '查看用户组',
  'firewall-cmd': 'firewalld 防火墙', certbot: 'Let\'s Encrypt 证书申请', pm2: 'Node 进程守护',
  'docker-compose': 'Compose 多容器编排', helm: 'Kubernetes 包管理', ansible: '自动化运维',
};
const SUBCOMMANDS = {
  docker: { run: '启动新容器', ps: '列出容器', logs: '看容器日志', exec: '进容器执行命令', build: '构建镜像', pull: '拉镜像', push: '推镜像', images: '列出镜像', stop: '停止容器', start: '启动容器', restart: '重启容器', rm: '删除容器', rmi: '删除镜像', compose: 'Compose 编排', inspect: '查看详情', network: '网络管理', volume: '数据卷管理', cp: '容器与宿主互拷文件', stats: '容器资源占用', prune: '清理无用资源' },
  git: { clone: '克隆仓库', pull: '拉取更新', push: '推送提交', commit: '提交', add: '暂存文件', status: '查看状态', log: '提交历史', branch: '分支管理', checkout: '切换分支/恢复文件', merge: '合并分支', rebase: '变基', stash: '暂存工作区', reset: '重置', diff: '查看差异', remote: '远程仓库管理', tag: '标签管理', fetch: '抓取远程更新' },
  kubectl: { get: '查看资源', describe: '资源详情', logs: '看 Pod 日志', exec: '进 Pod 执行', apply: '应用配置', delete: '删除资源', rollout: '发布管理', scale: '扩缩容', 'port-forward': '端口转发', top: '资源占用' },
  systemctl: { start: '启动服务', stop: '停止服务', restart: '重启服务', status: '服务状态', enable: '开机自启', disable: '取消自启', reload: '重载配置', 'daemon-reload': '重载 systemd 配置' },
  apt: { update: '更新软件源索引', upgrade: '升级软件包', install: '安装', remove: '卸载', search: '搜索包', show: '包详情' },
  'apt-get': { update: '更新软件源索引', upgrade: '升级软件包', install: '安装', remove: '卸载' },
  yum: { install: '安装', update: '更新', remove: '卸载', search: '搜索包' },
  npm: { install: '安装依赖', run: '运行脚本', start: '启动', build: '构建', publish: '发布包' },
  ip: { a: '查看网卡地址', addr: '查看网卡地址', route: '路由表', link: '网卡状态' },
  openssl: { req: '生成证书请求/自签证书', x509: '查看/转换证书', genrsa: '生成 RSA 私钥', s_client: '测试 TLS 连接', pkcs12: 'PFX 证书转换', verify: '验证证书链' },
};
const FLAGS = {
  '-r': '递归处理目录', '-R': '递归处理目录', '-f': '强制执行，不询问', '-v': '显示详细过程',
  '-h': '人类可读单位（或帮助）', '--help': '显示帮助', '-a': '全部（包含隐藏）', '-l': '长格式列表',
  '-i': '交互确认 / 忽略大小写（视命令而定）', '-n': '显示行号 / 不执行（视命令而定）',
  '-p': '指定端口 / 创建父目录（视命令而定）', '-u': '指定用户', '-g': '指定用户组',
  '-o': '输出到文件', '-O': '输出/远程文件名', '-e': '执行表达式 / 环境变量（视命令而定）',
  '-d': '后台运行 / 指定目录（视命令而定）', '-t': '分配终端 / 测试配置（视命令而定）',
  '-x': '解压 / 显示过程', '-c': '创建 / 执行命令字符串', '-z': 'gzip 压缩', '-j': 'bzip2 压缩',
  '-J': 'xz 压缩', '-k': '保留原文件 / 跳过证书校验', '-s': '静默 / 创建软链（视命令而定）',
  '-m': '提交信息 / 创建家目录', '-b': '新建分支 / 后台', '-w': '工作目录 / 覆盖写入',
  '-q': '安静模式', '-y': '自动确认 yes', '-9': '最高压缩 / 强制杀进程信号',
  '--version': '显示版本', '--force': '强制', '--recursive': '递归', '--verbose': '详细输出',
  '--dry-run': '试运行，不真执行', '--delete': '同步删除目标多余文件', '--exclude': '排除匹配项',
  '--name': '指定名称', '--restart': '重启策略', '--network': '指定网络', '--privileged': '特权模式',
  '-it': '交互式终端（-i + -t）', '-dit': '后台 + 交互终端', '-rf': '递归强制删除（危险）',
  '-xzf': '解压 tar.gz', '-xzvf': '解压 tar.gz 并显示过程', '-czvf': '打包压缩 tar.gz 并显示过程', '-xjvf': '解压 tar.bz2 并显示过程', '-xJvf': '解压 tar.xz 并显示过程', '-czf': '打包压缩 tar.gz', '-xvf': '解压并显示过程', '-cvf': '打包并显示过程',
  '-aux': '显示全部进程详情', '-ef': '显示全部进程', '-tlnp': '看监听 TCP 端口及进程',
  '-tunlp': '看监听 TCP/UDP 端口及进程', '-lah': '长格式+全部+人类可读', '-sh': '汇总大小人类可读',
  '-hT': '磁盘空间+文件系统类型', '-f': '跟随输出（tail）/ 强制',
  '-X': '指定请求方法', '-H': '请求头', '-d': '请求体数据', '--data': '请求体数据',
  '-L': '跟随重定向', '-I': '只看响应头', '--insecure': '跳过证书校验',
  '-P': '指定端口（scp）', '-i': '指定私钥文件（ssh）',
  '-fsSL': '失败静默 + 静默进度 + 显示错误 + 跟随重定向（curl 常用组合）',
  '-sSL': '静默进度 + 显示错误 + 跟随重定向（curl）',
  '-qO-': '安静下载并把内容输出到标准输出（wget，常配合管道）',
  '-O-': '把下载内容输出到标准输出（wget）',
};
const CONTEXT_FLAGS = {
  docker: { '-d': '后台运行容器', '-v': '挂载数据卷', '-e': '环境变量', '-p': '端口映射 宿主:容器', '--rm': '退出后自动删除容器' },
  curl: { '-d': '请求体数据', '-o': '保存到文件', '-I': '只看响应头', '-f': 'HTTP 错误时失败且不输出错误页（fail）', '--fail': 'HTTP 错误时失败且不输出错误页（fail）', '-s': '静默模式，不显示进度', '-S': '静默时仍显示错误信息', '-L': '跟随重定向', '-fsSL': '失败静默 + 静默进度 + 显示错误 + 跟随重定向（常用组合）' },
  tar: { '-f': '指定归档文件名', '-C': '切换到目录再操作', '-x': '解包', '-c': '打包', '-t': '列出包内文件' },
  ssh: { '-i': '指定私钥文件', '-p': '指定端口', '-L': '本地端口转发', '-R': '远程端口转发', '-N': '不执行命令只转发' },
  grep: { '-i': '忽略大小写', '-r': '递归搜索目录', '-n': '显示行号', '-v': '反向匹配', '-E': '扩展正则', '-c': '只统计匹配行数' },
  find: { '-name': '按文件名匹配', '-type': '按类型（f文件 d目录）', '-mtime': '按修改天数', '-size': '按大小', '-exec': '对结果执行命令', '-delete': '删除匹配文件' },
  tail: { '-f': '实时跟随新输出', '-n': '显示最后 N 行' },
  rsync: { '-a': '归档模式（保留权限时间）', '-v': '显示过程', '-z': '传输压缩', '-P': '显示进度+断点续传' },
  kubectl: { '-n': '指定命名空间', '-f': '指定配置文件', '-o': '输出格式' },
  git: { '-m': '提交信息', '-b': '新建并切换分支', '-f': '强制推送（慎用）' },
  npm: { '-g': '全局安装（global）', '--global': '全局安装（global）', '-D': '装为开发依赖', '--save-dev': '装为开发依赖', '-S': '装为生产依赖' },
  head: { '-n': '显示前 N 行', '-c': '显示前 N 字节' },
  journalctl: { '-u': '指定服务单元（unit）', '--unit': '指定服务单元（unit）', '-f': '实时跟随新日志', '-n': '显示最后 N 行', '--since': '只看该时间之后的日志', '-b': '只看本次开机日志', '-p': '按日志级别过滤' },
  wget: { '-q': '安静模式', '-O': '输出到指定文件', '-qO-': '安静下载并把内容输出到标准输出（常配合管道）', '-O-': '把下载内容输出到标准输出', '-c': '断点续传' },
  openssl: { '-new': '生成新的证书请求', '-newkey': '同时生成新私钥（如 rsa:2048）', '-keyout': '私钥输出文件', '-out': '输出文件', '-days': '证书有效天数', '-nodes': '私钥不加密（无密码）', '-x509': '直接生成自签证书', '-subj': '证书主体信息', '-text': '以文本形式输出详情', '-noout': '不输出编码内容', '-in': '输入文件', '-passout': '输出私钥的加密密码', '-config': '指定配置文件' },
};
const VALUE_FLAGS = new Set(['-newkey', '-keyout', '-out', '-days', '-subj', '-in', '-passout', '--unit', '--since', '-p', '-P', '-u', '-g', '-o', '-O', '-e', '-m', '-b', '-w', '-H', '-X', '--name', '--restart', '--network', '--exclude', '-v', '--volume', '--env', '--env-file', '--lines', '--config', '--file', '--tag', '-C', '--port', '--host', '--user', '--password']);
// 同一短参数在不同命令下是否带值完全不同（如 tail -f 不带值、kubectl -f 带文件名），按命令判定
const CONTEXT_VALUE_FLAGS = {
  kubectl: ['-f', '-n', '-o'], docker: ['-f', '-t'], 'docker-compose': ['-f'],
  grep: ['-e', '-f', '-m', '-A', '-B', '-C'], tail: ['-n', '-c'], head: ['-n', '-c'],
  journalctl: ['-u', '-n', '-p'], bash: ['-c'], sh: ['-c'], zsh: ['-c'],
  tar: ['-f', '-C'], ssh: ['-i', '-p', '-L', '-R'], scp: ['-i', '-P'],
  find: ['-name', '-type', '-mtime', '-size', '-exec'], curl: ['-H', '-X', '-d', '-o', '-u'],
  wget: ['-O'], git: ['-m', '-b'], npm: [], openssl: ['-newkey', '-keyout', '-out', '-days', '-subj', '-in', '-passout', '-config'],
};

function describeChmodMode(mode) {
  const digits = mode.padStart(4, '0');
  const special = { 0: '', 1: 'sticky 粘滞位', 2: 'setgid', 3: 'setgid+sticky', 4: 'setuid', 5: 'setuid+sticky', 6: 'setuid+setgid', 7: 'setuid+setgid+sticky' }[digits[0]];
  const perm = (d) => `${d & 4 ? 'r' : '-'}${d & 2 ? 'w' : '-'}${d & 1 ? 'x' : '-'}`;
  const [o, g, t] = [Number(digits[1]), Number(digits[2]), Number(digits[3])];
  return `权限 ${mode}：属主 ${perm(o)} / 属组 ${perm(g)} / 其他 ${perm(t)}${special ? '，含 ' + special : ''}`;
}

function tokenize(input) {
  const tokens = [];
  let cur = '', quote = null;
  const s = input.replace(/\\\r?\n/g, ' ');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) { if (ch === quote) quote = null; else cur += ch; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (/\s/.test(ch)) { if (cur) { tokens.push(cur); cur = ''; } }
    else cur += ch;
  }
  if (cur) tokens.push(cur);
  return tokens;
}

export function explainCommand(input) {
  const raw = input.trim();
  if (!raw) return null;
  // 按管道/连接符拆段（引号内的 | && ; 不算连接符）
  const segments = [];
  {
    let cur = '', quote = null;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (quote) { cur += ch; if (ch === quote) quote = null; continue; }
      if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
      const two = raw.slice(i, i + 2);
      if (two === '&&' || two === '||') { segments.push(cur, two); cur = ''; i++; continue; }
      if (ch === '|' || ch === ';') { segments.push(cur, ch); cur = ''; continue; }
      cur += ch;
    }
    segments.push(cur);
  }
  const segs = segments.map((x) => x.trim()).filter(Boolean);
  const parts = [];
  for (const seg of segs) {
    if (['|', '&&', '||', ';'].includes(seg)) {
      parts.push({ token: seg, desc: { '|': '管道：把前面的输出传给后面的命令', '&&': '前一条成功才执行下一条', '||': '前一条失败才执行下一条', ';': '顺序执行下一条' }[seg], kind: 'op' });
      continue;
    }
    const tokens = tokenize(seg);
    let idx = 0;
    // 环境变量前缀：FOO=bar cmd
    while (idx < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[idx])) {
      const eq = tokens[idx].indexOf('=');
      parts.push({ token: tokens[idx], desc: `设置环境变量 ${tokens[idx].slice(0, eq)}（仅对这条命令生效）`, kind: 'env' });
      idx++;
    }
    let cmd = tokens[idx] || '';
    if (cmd === 'sudo') {
      parts.push({ token: 'sudo', desc: '以管理员（root）权限执行', kind: 'cmd' });
      idx++;
      while (idx < tokens.length && tokens[idx].startsWith('-')) {
        const f = tokens[idx];
        parts.push({ token: f, desc: { '-u': '以指定用户身份执行', '-g': '以指定用户组身份执行', '-E': '保留当前环境变量', '-H': '把 HOME 设为目标用户家目录', '-i': '模拟登录 shell', '-s': '运行目标用户的 shell' }[f] || `sudo 参数 ${f}（词典未收录）`, kind: 'flag' });
        idx++;
        if ((f === '-u' || f === '-g') && tokens[idx]) { parts.push({ token: tokens[idx], desc: `↑ ${f} 的值`, kind: 'value' }); idx++; }
      }
      cmd = tokens[idx] || '';
      while (idx < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[idx])) {
        const eq = tokens[idx].indexOf('=');
        parts.push({ token: tokens[idx], desc: `设置环境变量 ${tokens[idx].slice(0, eq)}（仅对这条命令生效）`, kind: 'env' });
        idx++; cmd = tokens[idx] || '';
      }
    }
    if (cmd) parts.push({ token: cmd, desc: COMMANDS[cmd] || '命令（词典未收录）', kind: 'cmd' });
    const subs = SUBCOMMANDS[cmd] || {};
    for (let i = idx + 1; i < tokens.length; i++) {
      const tok = tokens[i];
      if (i === idx + 1 && subs[tok]) { parts.push({ token: tok, desc: subs[tok], kind: 'sub' }); continue; }
      const redir = tok.match(/^(>>|2>>|2>|>|<)(.+)$/);
      if (redir && tok !== '2>&1') {
        parts.push({ token: redir[1], desc: { '>': '输出重定向到文件（覆盖）', '>>': '输出追加到文件', '<': '从文件读入', '2>': '错误输出重定向', '2>>': '错误输出追加到文件' }[redir[1]], kind: 'op' });
        parts.push({ token: redir[2], desc: '重定向目标文件', kind: 'value' });
        continue;
      }
      if (tok === '>' || tok === '>>' || tok === '<' || tok === '2>' || tok === '2>&1') {
        parts.push({ token: tok, desc: { '>': '输出重定向到文件（覆盖）', '>>': '输出追加到文件', '<': '从文件读入', '2>': '错误输出重定向', '2>&1': '错误输出合并到标准输出' }[tok], kind: 'op' });
        continue;
      }
      if (tok.startsWith('-')) {
        let flag = tok, inline = null;
        if (tok.includes('=')) { const j = tok.indexOf('='); flag = tok.slice(0, j); inline = tok.slice(j + 1); }
        let desc = (CONTEXT_FLAGS[cmd] || {})[flag] || FLAGS[flag];
        if (!desc && /^-[a-zA-Z]{2}$/.test(flag)) {
          const each = [...flag.slice(1)].map((c) => (CONTEXT_FLAGS[cmd] || {})['-' + c] || FLAGS['-' + c]).filter(Boolean);
          desc = each.length === 2 ? each.join('；') : '组合参数（词典未收录）';
        }
        // 单横线长参数（如 openssl -newkey）整体未收录，绝不逐字母拆解编造解释
        parts.push({ token: tok, desc: desc || `参数 ${flag}（词典未收录）`, kind: 'flag' });
        const noValue = (cmd === 'npm' && (flag === '-g' || flag === '--global'));
        const takesValue = CONTEXT_VALUE_FLAGS[cmd] ? CONTEXT_VALUE_FLAGS[cmd].includes(flag) : VALUE_FLAGS.has(flag);
        if (inline === null && !noValue && takesValue && tokens[i + 1] && !tokens[i + 1].startsWith('-')) {
          parts.push({ token: tokens[i + 1], desc: `↑ ${flag} 的值`, kind: 'value' });
          i++;
        }
        continue;
      }
      if (cmd === 'chmod' && /^[0-7]{3,4}$/.test(tok)) {
        parts.push({ token: tok, desc: describeChmodMode(tok), kind: 'arg' });
        continue;
      }
      if (cmd === 'dd' && /^(if|of|bs|count|seek|skip|status|conv)=/.test(tok)) {
        const [k, v] = tok.split(/=(.*)/s).filter((x) => x !== '');
        const ddDesc = { if: `输入文件/设备：${v}`, of: `输出文件/设备：${v}（会覆盖写入，务必确认）`, bs: `块大小：${v}`, count: `只拷贝 ${v} 个块`, seek: `输出跳过 ${v} 个块`, skip: `输入跳过 ${v} 个块`, status: `进度显示方式：${v}`, conv: `转换选项：${v}` }[k];
        parts.push({ token: tok, desc: ddDesc, kind: 'arg' });
        continue;
      }
      parts.push({ token: tok, desc: '参数/路径/目标', kind: 'arg' });
    }
  }
  return parts;
}
