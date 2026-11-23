---
status: draft
date: 2026-11-23
topic: connection-command-manager
design_source: C:/Users/YJD/Downloads/netassist-app.html（新版原型，1995 行）
prev_source: docs/ui/netassist-app.html（当前已实现的旧版原型，1489 行）
---

# NetAssist 连接管理 / 快捷指令 — 设计文档

## 1. 意图与为什么

当前 UI 的连接管理和快捷指令都挤在左侧栏里：侧栏顶部一个搜索框同时筛连接和指令，中部是「连接列表」和「快捷指令」两个纵向列表，发送区顶部再从全局指令里取前 N 条做一排 chip。

新版原型把这两块彻底改了位置和形态：**去掉左侧栏**，连接管理搬到窗口顶部一条标题栏（连接胶囊条 + 连接浮层），快捷指令搬到发送框上方（单行折叠头 + 悬浮抽屉 + 设置浮层），并引入「哪些指令出现在快捷栏」按连接分别保存的概念。

用户已确认采用这个骨架：去掉左侧栏。

真正的动机有三条：
1. 工作区横向空间还给消息流（侧栏常驻 292px，收起后 52px 仍占位）。
2. 连接切换要变成「随手一件事」——顶部一直可见，不用找侧栏。
3. 快捷指令从「全局一锅端」变成「这个连接用什么，就只显示什么」，同时保留跨连接复用同一套指令库。

## 2. 目标 / 非目标 / 反目标

**目标**
- 删除左侧栏，标题栏承担连接入口、连接切换、重命名、关闭与设置入口。
- 连接总览以浮层形式提供搜索、按状态分组、批量固定、逐条固定/取消固定。
- 快捷指令以「发送区上方的折叠头 + 抽屉」呈现，按文件夹分组；可见性按连接保存。
- 快捷指令管理以浮层形式提供树形浏览、搜索、逐条/逐文件夹（三态）显示开关、指令的新增/编辑/移动/删除。
- 文件夹真可用：新建时可指定父级（支持多层）、可重命名、可删除（子项上移到父级，不级联）。
- 保持现有的发送、编码、换行、HEX、历史、消息、统计行为不变。

**非目标**
- 不重做消息流、统计条、发送工具条（编码/HEX/历史）的视觉与行为。
- 不做指令的拖拽排序（原型没有），也不做文件夹拖拽。
- 不改动主进程连接逻辑（TCP/UDP 实现）与 IPC 数据面。
- 不为旧侧栏提供「兼容开关」。

**反目标**
- 左侧栏以另一种形式（例如折叠抽屉）继续存在，或新旧两套入口并存。
- 迁移时丢掉用户已有的快捷指令分组与内容。
- 为了「像原型」而牺牲已实现的能力（重命名、关闭、按类型着色、连接排序）。

## 3. 约束

1. **窗口目前是系统原生边框**（`src/main/index.ts` 未设置 titleBarStyle）。原型的标题栏含 macOS 红黄绿按钮，直接照搬会出现原生标题栏 + 应用标题栏双条。
2. **持久化分两处**：标签与连接配置在 electron-store（`config.json`，主进程 `src/main/store/tab-store.ts`）；设置与 UI 偏好在 localStorage（`netassist.settings`）。
3. **现有快捷指令是全局扁平数据**：`QuickSendItem { id, name, content, groupId? }` + `QuickSendGroup { id, name }`，已落盘到 `quickSend.items/groups`。
4. **现有测试覆盖 store 行为**：`tab-store.test.ts`、`tab-meta.test.ts`、`ui-store.test.ts`、`settings-schema.test.ts`、`sendpanel-render.test.tsx` 等，类型与设置项变更必须同步改测试。
5. **electron-store 的 `defaults` 会被合并并回写**，因此「某个键是否存在」不能用来判断迁移是否执行过（见 §8）。
6. **原型自身有三处缺口**，不能照抄：
   - 有 `.cq-edit` 样式和 `edit-cmd` 分支，但没有渲染编辑按钮（现在应用有铅笔按钮，不能丢）。
   - 指令必须属于某个文件夹，现有数据允许 `groupId` 为空（未分组）。
   - 标题栏是 macOS 风格，跨平台不可直接复用。
6. **应用最小窗口 900×600**（`main/index.ts`），标题栏在 900 宽下要塞下 品牌 + 连接入口 + 若干胶囊 + 设置按钮，胶囊必须可横向滚动。

## 4. 方案与取舍

**方案 A（选中）：整块照搬原型的骨架**
标题栏胶囊 + 连接浮层；发送区快捷栏 + 抽屉 + 设置浮层；数据升级为文件夹树 + 每连接可见集合。
- 优点：与原型一致；工作区最大化；连接常驻可见；两条功能线（连接 / 指令）从「争用同一块侧栏」变成各归其位。
- 代价：连接排序、侧栏宽度、折叠 rail、统一搜索这些现有交互需要重新安置或删除；数据结构要迁移。

**方案 B：保留左侧栏，只把两块内容换成原型样式**
- 优点：改动小，风险低，测试基本不动。
- 缺点：原型的核心是「用顶部和发送区替代侧栏」，保留侧栏等于只学了皮；工作区仍然被占；连接浮层和侧栏连接列表会重复。用户已否决。

**方案 C：侧栏默认收起成 rail，点击展开为浮层**
- 优点：保留搜索与列表的「大列表」体验。
- 缺点：多一套展开/收起状态与动画；本质上仍是方案 B 的变体，且与标题栏胶囊职责重叠。

结论：A。B/C 的保留价值（大列表检索）由连接浮层与指令设置浮层各自的搜索框承接。

## 5. 布局与组件树

```
.app-root
├─ <TitleBar>                      46px，可拖拽窗口
│  ├─ 品牌区（网络图标 + NetAssist + 副标题）
│  ├─ <ConnSwitch>                 ● 连接 2/3 ⌄   → 开关 ConnPanel
│  ├─ <ConnRail>                   已固定连接胶囊（当前 + 未隐藏），横向滚动、拖拽排序、双击/F2 改名
│  ├─ spacer
│  └─ 设置按钮（sliders）
├─ <ConnPanel>                     fixed，锚定 ConnSwitch 下方
├─ <CmdDrawer>                     fixed，锚定 CmdBar 上方（浮在消息区之上）
├─ <CmdPanel>                      fixed，锚定 CmdBar 上方（与抽屉互斥）
└─ <main.workspace>
   └─ <TabContent>
      ├─ ws-header（类型图标 / 名称 / 配置 / 状态胶囊 / 分屏）
      ├─ <MessageList>
      ├─ <StatsBar>
      └─ <SendPanel>.composer
         ├─ cmp-toolbar（编码 / HEX / 历史 / 发送）
         ├─ <CmdBar>               单行折叠头
         ├─ cmp-row（CrPreservingEditor）
         └─ cmp-hint
```

窗口层：`TitleBar` 在 `.app-body` 之前，`.app-body` 只剩 `<main.workspace>`（不再有 aside）。三个浮层都是 `position: fixed` 且渲染在同一个层级容器里，避免被 `.workspace` 的 `overflow: hidden` 裁剪。

## 6. 连接管理

### 6.1 标题栏连接条

- `ConnSwitch`：状态点（任一连接在线 → 绿；仅连接中 → 黄；否则灰）+ 文案「连接」+ `在线数/总数` + 箭头。`aria-haspopup="dialog"`、`aria-expanded`。
- `ConnRail`：`pinned = tabs.filter(t => t.id === activeId || !hiddenConnIds.has(t.id))`，按 tabs 顺序渲染胶囊。
  - 胶囊：状态点 + 名称（`max-width: 168px`，省略号）；当前项加 `.active`（白底 + 描边 + 轻投影）；非在线加 `.offline`（名称变灰）。
  - 点击：切换连接；若该 id 在隐藏集合里则同时移除（与原型一致）。
  - 双击 / F2：就地改名。输入框宽 `clamp(84, 名称长度×13+20, 150)`，Enter 提交、Esc 取消、失焦提交；超过 32 字截断。
  - **拖拽排序（保留现有能力）**：胶囊为 `draggable`，`dragstart` 记录 id，`dragover` 显示 2px 插入线，`drop` 调 `reorderTabs(from, to)`。
  - 胶囊 `title`：`名称 · 状态 · 端点 · 双击重命名`。
- 无固定连接时：一颗虚线胶囊「未固定连接 · 展开列表」，点击打开浮层。
- 设置按钮固定在标题栏右端。

### 6.2 连接浮层（ConnPanel）

结构自上而下：
1. 头部：标题「连接」+ 副标题「N 在线 · M 个连接」；右侧 `+`（新建连接菜单，复用 `Menu`）与 `×`。
2. 说明行：「点按行切换连接，眼睛图标固定到标题栏」。
3. 搜索框：匹配 名称 / 类型标签 / 状态标签 / 端点，实时过滤。
4. 工具条：「全部固定」「仅固定在线」+ 右侧「N 个固定」。
5. 列表：分组「当前连接」「在线」「离线」（空组不渲染，组头带数量）。
   - 行：状态点 + 名称（当前加「当前」小胶囊）+ 元信息「TCP Client · 已连接 · 127.0.0.1:2001」；尾部 眼睛 与 ×。
   - 眼睛：当前连接 `disabled`（`aria-pressed=true`，提示「当前连接始终固定在标题栏」）；其余切换固定/隐藏，隐藏只影响标题栏，不断开连接。
   - ×：断开并关闭该连接；关闭后焦点落到列表首个可聚焦行，列表空则回到浮层容器。
6. 底部提示：「未被固定的连接仍可在此切换，隐藏不会断开连接」。

行为：点击行切换连接并关闭浮层；点击外部、Esc、打开其它浮层时关闭；窗口 resize 时重新定位；浮层最大高度 `calc(100vh - 60px)`，列表内部滚动。

### 6.3 状态规则

| 概念 | 存放 | 语义 |
|---|---|---|
| `hiddenConnIds` | localStorage `netassist.hiddenConns` | 被隐藏的连接不进入标题栏胶囊，但仍可在浮层切换 |
| 当前连接 | `tab-store.activeTabId` | 永远固定；切换时自动从隐藏集合移除 |
| 固定计数 | 派生 | `tabs.filter(t => t.id === activeId || !hidden).length` |

加载时清洗：丢弃不存在于当前 tabs 的 id；删除 `activeTabId`。

## 7. 快捷指令

### 7.1 数据结构

```ts
export interface QuickCommand { id: string; name: string; content: string }

export interface QuickCommandFolder {
  id: string
  name: string
  open: boolean          // 树/抽屉的展开态
  commands: QuickCommand[]
  folders: QuickCommandFolder[]
}

export interface QuickCommandTree {
  version: 2
  commands: QuickCommand[]        // 根层（未分组）命令
  folders: QuickCommandFolder[]
}
```

- **根层可以放命令**：`tree.commands` 就是「未分组」，因此「删除文件夹时子项上移」在根层永远有落点，不需要「至少保留一个文件夹」这类特例。
- 树无深度限制；渲染统一用 `depth` 缩进。
- 命令不携带 `folderId`，归属由树位置表达；移动命令 = 从旧节点摘除、插入新节点。
- **文件夹管理（本期范围）**：
  - 新建：可指定父文件夹（`select`，含「根层」，按层级缩进）；文件夹行上另有「在此新建子文件夹」快捷入口。
  - 重命名：文件夹行尾 `⋯` 菜单 → 重命名，走同一个文件夹弹窗。
  - 删除：文件夹行尾 `⋯` 菜单 → 删除，**不级联**——其 `commands` 追加到父级 `commands`、其 `folders` 追加到父级 `folders`（根层即 `tree.commands` / `tree.folders`），顺序保持；命令 id 不变，所以各连接的可见集合无需改动。删除前弹确认框，写明将上移的指令数与子文件夹数。
  - 不做文件夹拖拽换父级（见 §2 非目标），换父级只能新建后移动其内容。

### 7.2 每连接可见性

- `TabState.hiddenCommandIds: string[]`，随 `PersistedTab` 一起落盘；缺省 `[]` = 全部显示。
- 语义：**存隐藏集合**（与原型一致），新增指令默认对所有连接可见；删除指令时从所有连接的隐藏集合里剔除。
- 派生：`visibleCount(tab)`、`folderTriState(tabId, folder)`（`on | off | mixed`）。
- 关闭连接时该连接的可见性记录随标签一起消失。

### 7.3 快捷指令栏（CmdBar）

单行，位于 `cmp-toolbar` 与输入框之间：
```
[📁 快捷指令  5/9  ⌄]   [连接名 · 仅本连接]        [👁 快捷指令设置]  [+]
```
- 计数 = 当前连接可见条数 / 指令总数。
- 右侧「快捷指令设置」打开 CmdPanel；`+` 打开新增指令弹窗（所属文件夹默认取上次使用值，其次第一个根文件夹，都没有则为「未分组 / 根层」）。
- 无连接时禁用并提示「请先建立连接」。

### 7.4 快捷指令抽屉（CmdDrawer）

- 位置：`position: fixed`，宽度与 CmdBar 一致，`bottom = 视口高 - 栏顶 + 6`，`max-height = min(46vh, 360px)`；内容滚动、`overscroll-behavior: contain`。
- 头部：「当前连接」+ 连接名 + 右侧收起按钮。
- 主体：按文件夹车道（lane）渲染——车道头是完整路径（`Modbus / 寄存器操作`）+ 该组可见数；车道内是该组可见命令的 chip（名称 + ▶）。
- chip 点击 = 填入发送框（不发送）；▶ = 填入并立即发送（未连接则 toast「请先建立连接」）。
- 三种空态：无连接 / 无指令（「+ 添加快捷指令」）/ 全部被隐藏（「当前连接未显示任何指令 · 打开快捷指令设置」）。
- 打开时关闭 ConnPanel 与 CmdPanel；Esc、点击外部关闭，焦点回到折叠头。

### 7.5 快捷指令设置浮层（CmdPanel）

- 头部：「快捷指令」+ 当前连接名；说明「眼睛图标控制是否出现在快捷栏，按连接分别保存」；右侧 `📁 新建文件夹`、`+` 新增指令、`×`。
- 搜索：匹配命令名称与内容（命中时自动展开命中路径）。
- 工具条：「全部显示」+ 右侧「N / M 显示」。
- 树：
  - 文件夹行：chevron + 文件夹图标 + 名称 + `可见/总数`；尾部三态眼睛（全显 / 部分 / 全隐），点击规则：仍有隐藏项 → 全显，否则全隐；再尾部一个 `⋯`（悬停/聚焦显现），菜单含「在此新建子文件夹 / 重命名 / 删除」。
  - 命令行：缩进 + 名称 + 内容预览（单行省略）；尾部 眼睛 + ▶ + 铅笔（补原型缺口），铅笔或双击行进入编辑弹窗。
  - 根层命令直接排在文件夹之后，带一个「未分组」小节头（无三态眼睛，逐条控制）。
  - 点击名称 = 填入发送框（不发送）。
- 文件夹删除的确认框写明：「删除文件夹「X」？其中 N 条指令、M 个子文件夹将移到上一级。」确认后焦点落到父级行。
- 底部提示：「快捷指令设置按连接分别保存；编辑指令可调整名称、内容与所属文件夹」。
- 打开时关闭抽屉与连接浮层；锚定在 CmdBar 上方，空间不足翻到下方。

### 7.6 指令编辑弹窗

- 字段：指令名称、指令内容（沿用 `CrPreservingEditor`，保留 CR/LF 风格）、所属文件夹（`select`：首项「未分组（根层）」+ 所有文件夹按层级缩进）。
- 编辑态左下角「删除指令」（危险色，二次确认）；底部「取消 / 保存」。
- 保存校验：名称与内容都不能为空。改文件夹 = 从旧节点摘除并插入新节点尾部。

### 7.7 文件夹弹窗

- 两种模式共用：**新建**（父文件夹 `select`，默认当前选中节点，含「根层」）与**重命名**（只显示名称输入）。
- 名称不能为空、同父级下重名给出提示（默认允许重名但提示，不阻塞）。
- 删除确认是独立的小模态，文案见 §7.5。

### 7.8 快捷键

| 键 | 行为 |
|---|---|
| Ctrl/Cmd + K | 开关快捷指令抽屉（焦点在输入框时同样生效） |
| Esc | 依次关闭 菜单 → 弹窗 → 连接浮层 → 指令设置浮层 → 抽屉 |
| F2 | 焦点在连接胶囊上时就地改名 |
| Enter / Space | 焦点在 chip 上时填入发送框 |
| Ctrl + Enter / Ctrl + ↑↓ | 发送 / 发送历史（不变） |

## 8. 持久化与迁移

**连接**
- `hiddenConnIds`：localStorage `netassist.hiddenConns`，写回时机为每次切换固定状态；读取时清洗失效 id。

**指令树**
- 新键：electron-store `commandTree`（`{ version: 2, commands, folders }`），**不写入 defaults**。
- 迁移判据用显式版本标记，而不是「键是否存在」：`StoreSchema` 增加 `meta: { commandTreeVersion?: number }`。当 `meta.commandTreeVersion !== 2` 时执行迁移，成功后写入 `commandTree` 与 `meta.commandTreeVersion = 2`。
  - 原因：electron-store/conf 会把 defaults 合并进内存并回写磁盘，`has('commandTree')` 在 defaults 存在时恒为真，用「键存在」判断会让迁移永不触发，老用户指令库变空。
- **旧 `quickSend` 是冻结快照**：迁移后只读、不再回写，也不做 tree→flat 投影双写（新结构里的嵌套文件夹与每连接可见集合无法无损投影，双写只会制造不一致）。它只在 `meta.commandTreeVersion` 缺失时被读取一次。
- 「回滚」的承诺 = 回到升级前的指令库，而不是回滚升级后的编辑。
- 迁移规则（主进程 `getQuickSend`/`migrateLegacyQuickSend`）：
  1. 每个旧 group → 根文件夹，`id` 沿用 group id，`open = true`。
  2. `groupId` 命中的 item → 对应文件夹的 `commands`，`id` 沿用 item id。
  3. `groupId` 为空或指向不存在的 group → 进 `tree.commands`（根层 / 未分组），不新建文件夹。
  4. 旧数据为空 → 返回 `{ version: 2, commands: [], folders: [] }`。
  5. 未知字段丢弃；`name` 为空的 group 跳过（保持现有容错风格）。
  6. 迁移不产生任何「自动文件夹」，因此不存在删不掉的系统文件夹。
- 迁移函数必须是**纯函数**并配单测（旧结构 → 新结构、空数据、孤儿 groupId、嵌套不适用等）。

**标签**
- `PersistedTab` 增加可选 `hiddenCommandIds?: string[]`；加载时缺省 `[]`，并剔除已不存在的命令 id。

## 9. 窗口外观

- 主进程：`titleBarStyle: 'hidden'`；Windows/Linux 用 `titleBarOverlay: { color: '#ffffff', symbolColor: '#1d1d1f', height: 46 }`；macOS 用 `titleBarStyle: 'hiddenInset'` + `trafficLightPosition: { x: 14, y: 17 }`。
- 渲染层：`.titlebar { -webkit-app-region: drag }`，其中所有按钮、输入框、胶囊为 `no-drag`。
- 平台适配：`preload` 暴露 `platform`（`process.platform`）。macOS 左侧预留 84px 给红黄绿；Windows/Linux 右侧预留 138px 给系统控件；通过 `.titlebar[data-platform]` 切换 padding。
- **兜底**：若 `navigator.windowControlsOverlay` 不可用（`visible === false`）且平台为 win32/linux，则渲染自绘的 最小化 / 最大化 / 关闭 三颗按钮，走新增 IPC `WINDOW_MINIMIZE` / `WINDOW_TOGGLE_MAXIMIZE` / `WINDOW_CLOSE`。这条兜底保证「改无边框」不会让用户关不掉窗口。
- 无边框后仍要保证：双击标题栏空白处最大化（Electron 在 drag 区域默认支持）；最小尺寸 900×600 不变。

## 10. 样式来源

从新版原型迁移以下 CSS 块（类名与数值保持，宿主选择器按需改写）：
- `.titlebar`、`.app-title`、`.conn-switch`、`.conn-rail`、`.conn-tab`（46–76 行）
- `.conn-panel` 及 `.cp-*`（77–120 行）
- `.cmd-bar` / `.cmd-drawer` / `.cmd-lane` / `.chip`（260–311 行）
- `.cmd-panel` / `.cq-*`（312–340 行）
- 浮层定位改为固定偏移量计算（React 侧），不沿用原型的 `left/top` 硬编码。

沿用现有 `design/tokens.css` 变量，不引入新令牌。

## 11. 改动清单

**新增**
- `components/layout/TitleBar.tsx` / `.css`
- `components/connections/ConnRail.tsx`
- `components/connections/ConnPanel.tsx` / `.css`
- `components/quick-send/CmdBar.tsx` / `.css`
- `components/quick-send/CmdDrawer.tsx`
- `components/quick-send/CmdPanel.tsx` / `.css`
- `components/quick-send/CommandModal.tsx`
- `components/quick-send/FolderModal.tsx`（新建 / 重命名 / 删除确认）
- `components/layout/WindowControls.tsx`（兜底）
- `hooks/useAnchoredPanel.ts`（fixed 定位 + 翻转 + resize 重算）
- `store/command-tree.ts`（纯函数：遍历/查找/插入/移动/删除、文件夹增删改与子项上移、过滤、计数、三态）
- `store/__tests__/command-tree.test.ts`

**修改**
- `shared/types.ts`：新树类型；`TabState.hiddenCommandIds`；`PersistedTab.hiddenCommandIds?`
- `main/store/tab-store.ts`：`commandTree` 键 + 迁移函数
- `main/index.ts`：窗口选项
- `main/ipc/ipc-router.ts`、`shared/ipc-channels.ts`、`preload/index.ts`、`env.d.ts`：窗口控制兜底 IPC + `platform`
- `store/tab-store.ts`：指令树 actions（含 `addFolder(parentId)` / `renameFolder` / `removeFolder`）、可见性 actions、`loadQuickSend` 改读 `commandTree`；删除文件夹后不清理可见集合（id 不变）
- `store/ui-store.ts`：删除 `sidebarCollapsed`/`sidebarFilter`；新增浮层开关、`commandModal` 目标
- `store/settings-schema.ts`：删除 `quickTagsCount`
- `store/tab-meta.ts`：`connEndpoint(tab)`、搜索匹配函数
- `components/send/SendPanel.tsx`：用 `<CmdBar/>` 替换 `cmp-chips`
- `components/layout/MainLayout.tsx`：`<TitleBar/>` + 浮层挂载
- `components/common/Icons.tsx`：补 `eye`、`eye-off`
- `src/renderer/src/components/layout/MainLayout.css`、`base.css`：移除侧栏相关基元

**删除**
- `components/layout/Sidebar.tsx` / `.css`
- `components/tab/TabBar.tsx` / `.css`（能力迁入 ConnRail / ConnPanel）
- `components/quick-send/QuickSendPanel.tsx` / `.css`（拆成 CmdBar / CmdDrawer / CmdPanel / CommandModal / FolderModal）

## 12. 测试与验收

**单测（vitest）**
- `command-tree`：迁移、插入/移动/删除、深度遍历、过滤（命中路径自动展开）、三态计数。
- `command-tree` 文件夹：按父级新建、重命名、删除时「命令与子文件夹上移到父级且顺序不变」、根层删除后命令落到 `tree.commands`、不级联。
- `tab-store`：新增/编辑/移动指令、删除指令后清理可见集合、可见性切换、加载时清洗失效 id。
- `settings-schema`：`quickTagsCount` 移除后旧 localStorage 数据不报错（多余键被忽略）。
- 保留并修正 `sendpanel-render.test.tsx`（chip 区改为 CmdBar）。

**组件测试（@testing-library/react）**
- ConnPanel：点击行切换连接；眼睛切换固定；当前连接眼睛禁用；搜索过滤；批量按钮。
- CmdPanel：文件夹三态眼睛、单条开关、「全部显示」、铅笔进入编辑；`⋯` 菜单的新建子文件夹 / 重命名 / 删除，删除确认后子项出现在父级。
- CmdDrawer：chip 填入、▶ 发送、空态文案。

**手工验收**
1. 无标签时启动：欢迎页 + 标题栏「未固定连接 · 展开列表」，**不渲染发送区与快捷栏**；建一个连接但未连上时，发送区出现，快捷栏内为空态「请先建立连接」。
2. 建 3 个连接 → 全部出现在胶囊；隐藏 2 个 → 浮层仍可切换；当前连接眼睛不可点。
3. 双击胶囊改名、F2 改名、Esc 取消；拖拽排序后重开应用顺序保留。
4. 快捷栏只显示当前连接勾选的指令；切到另一个连接，显示集合不同；重启后保持。
5. 三态眼睛：部分显示时点击 → 全显；全显时点击 → 全隐。
6. 编辑指令换文件夹 → 抽屉里立刻换车道；删除指令 → 所有连接的快捷栏同步消失。
7. 文件夹：在 `Modbus` 下建子文件夹 → 抽屉出现 `Modbus / 子文件夹` 车道；重命名即时生效；删除该子文件夹 → 其指令回到 `Modbus` 且顺序不变。
8. 删除根层文件夹 → 其指令出现在「未分组」小节，且仍只对原来勾选的连接可见。
9. Ctrl+K 开抽屉、Esc 逐层关闭、点击外部关闭。
10. Windows 下窗口可最小化/最大化/关闭（含兜底路径）；macOS 红黄绿与标题栏不重叠。
11. `npm run test`、`npm run build`、`npm run dev` 三项通过。

## 13. 风险与缓解

| 风险 | 影响 | 缓解 |
|---|---|---|
| 无边框窗口在某平台无法关闭 | 高 | `windowControlsOverlay` 检测 + 自绘按钮兜底；Windows 真机先验 |
| 旧数据迁移出错 | 高 | 迁移为纯函数 + 单测；旧 `quickSend` 键保留不删；新键写入失败时仍可用旧数据 |
| 浮层定位在窗口缩放/滚动后漂移 | 中 | 统一 `useAnchoredPanel`，监听 resize；不用硬编码 left/top |
| 去掉侧栏后检索变弱 | 中 | 两个浮层各自带搜索；连接浮层按 名称/类型/状态/端点 匹配 |
| 测试大面积红 | 中 | 先改类型与 store，再改组件，最后统一跑测试 |
| 胶囊太多导致标题栏溢出 | 低 | 横向滚动 + 隐藏阈值靠「仅固定在线」批量收敛 |

## 14. 留给实现者的决定

- 浮层动画细节（时长/位移量）按 tokens 的 `--motion-fast/base` 自行取值。
- 抽屉最大高度、胶囊最大宽度等具体像素，可依据实际字体渲染微调 ±2px。
- 连接浮层分组是否区分「连接中」单列（原型无），由实现者按状态语义判断。
- 组件文件拆分粒度（ConnRail 是否独立文件）不影响行为，按可读性决定。
