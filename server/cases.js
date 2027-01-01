// Public, fictional fixtures only. Answer keys never enter the learner response.
export const cases = [
  {
    id: 'library', title: '图书馆设备交接', category: '电子取证', level: '简单', tag: '记录核对',
    intro: '根据图书馆的交接登记表，核对设备的移交日期和资产编号。',
    file: '交接登记表', rows: [
      ['交接日期', '设备名称', '资产编号', '接收部门'],
      ['2026-09-03', '便携投影仪', 'LIB-042', '阅读推广部'],
      ['2026-09-05', '文档扫描仪', 'LIB-017', '典藏部'],
      ['2026-09-08', '文档扫描仪', 'LIB-065', '采编部'],
      ['2026-09-10', '电子阅读器', 'LIB-031', '读者服务部']
    ],
    questions: [
      { id: 'date', prompt: '典藏部接收文档扫描仪的日期是哪一天？', format: 'YYYY-MM-DD', points: 10, key: '2026-09-05' },
      { id: 'asset', prompt: '采编部接收的同型号设备，其资产编号是什么？', format: '大写字母-三位数字', points: 20, key: 'LIB-065' }
    ]
  },
  {
    id: 'archive', title: '消失的归档记录', category: '电子取证', level: '中等', tag: '时间线',
    intro: '对比两个版本的归档清单，找出缺失条目和最后一次保存时间。',
    file: '归档清单对照表', rows: [
      ['记录号', '上午版', '下午版', '最后保存'],
      ['AR-21', '有', '有', '08:13'], ['AR-22', '有', '无', '09:26'],
      ['AR-23', '无', '有', '13:48'], ['AR-24', '有', '有', '14:20']
    ],
    questions: [
      { id: 'record', prompt: '上午有、下午缺失的记录号是什么？', format: 'AR-两位数字', points: 20, key: 'AR-22' },
      { id: 'time', prompt: '这条缺失记录最后保存于几点？', format: 'HH:mm', points: 20, key: '09:26' }
    ]
  },
  {
    id: 'shift', title: '值班室的时间差', category: '应急响应', level: '简单', tag: '值班记录',
    intro: '阅读一段值班日志，计算从收到告警到恢复服务的时间。',
    file: '值班日志', rows: [['时间', '事件'], ['14:02', '收到告警'], ['14:09', '确认影响范围'], ['14:27', '服务恢复'], ['14:32', '提交报告']],
    questions: [{ id: 'minutes', prompt: '从收到告警到服务恢复共用时多少分钟？', format: '只填整数', points: 10, key: '25' }]
  },
  {
    id: 'backup', title: '备份恢复演练', category: '应急响应', level: '中等', tag: '恢复评估',
    intro: '根据演练记录判断最近的可用备份，并估算数据缺口。',
    file: '当日演练记录', rows: [['时间', '批次', '校验结果'], ['09:00', 'A01', '通过'], ['09:30', 'A02', '通过'], ['10:00', 'A03', '未通过'], ['10:15', '演练开始', '—']],
    questions: [
      { id: 'batch', prompt: '演练开始前最近一次通过校验的批次是？', format: '一位大写字母和两位数字', points: 15, key: 'A02' },
      { id: 'gap', prompt: '该批次到演练开始之间相差多少分钟？', format: '只填整数', points: 25, key: '45' }
    ]
  },
  {
    id: 'access', title: '档案室权限复核', category: '等保', level: '简单', tag: '最小权限',
    intro: '核对归档岗位的权限分配，找出超出职责范围的一项。',
    file: '岗位权限表', rows: [['岗位', '批准权限', '实际权限'], ['查阅员', '读取', '读取、删除'], ['归档员', '读取、写入', '读取、写入']],
    questions: [{ id: 'permission', prompt: '查阅员多获得了哪项权限？', format: '两个汉字', points: 10, key: '删除' }]
  },
  {
    id: 'storage', title: '存储容量核算', category: '杂项', level: '中等', tag: '数据换算',
    intro: '统一文件大小的计量单位，核算空间余量。1 GiB 等于 1024 MiB。',
    file: '存储空间清单', rows: [['项目', '大小'], ['总容量', '2 GiB'], ['影像文件', '896 MiB'], ['文档文件', '384 MiB']],
    questions: [{ id: 'space', prompt: '除上述两类文件外没有其他占用，还剩多少 MiB？', format: '只填整数', points: 20, key: '768' }]
  }
]
