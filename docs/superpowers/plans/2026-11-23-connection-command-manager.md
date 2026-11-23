# 连接管理 / 快捷指令重构 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 去掉左侧栏，把连接管理搬到标题栏 + 浮层，把快捷指令改成发送区折叠头 + 抽屉 + 设置浮层，并让「哪些指令显示」按连接保存。

**Architecture:** 展示层新增 TitleBar / ConnRail / ConnPanel / CmdBar / CmdDrawer / CmdPanel 六个组件；数据层把扁平的 `quickSendItems/Groups` 换成递归 `QuickCommandTree`（根层可放命令 = 未分组），每连接的可见性存进 `PersistedTab.hiddenCommandIds`；主进程用 `meta.commandTreeVersion` 做一次性迁移，旧 `quickSend` 冻结保留。

**Tech Stack:** Electron 28 · React 18 · TypeScript · Zustand · electron-store · Vitest + @testing-library/react（jsdom 按文件 docblock）

**Spec:** `docs/superpowers/specs/2026-11-23-connection-command-manager-design.md`

## Global Constraints

- 不改 `ConnectionManager` 与 IPC 数据面（connect/send/disconnect 行为原样）。
- 界面文案用中文，沿用 `design/tokens.css` 变量，不新增设计令牌。
- 迁移必须是纯函数 + 单测；旧 `quickSend` 键不删除、不回写。
- 组件测试文件首行写 `// @vitest-environment jsdom`。
- 每次提交前跑 `npx vitest run`；收尾跑 `npm run build`。

## Review Focus

1. 老用户升级后指令库为空（迁移未触发）——Task 2 断言「无版本标记 + 有旧数据 → 迁移出 N 条」。
2. 无边框窗口在 Windows/Linux 关不掉——Task 4 的兜底按钮与 `windowControlsOverlay` 检测，手工验收。
3. 删除文件夹后指令丢失——Task 1 断言子项上移到父级且顺序不变。
4. 切换连接后快捷栏显示错集合——Task 3 断言两个标签的 hidden 集合互不影响。
5. 浮层遮住输入框 / 窗口缩放后错位——Task 6 的 `useAnchoredPanel` 翻转与 resize 重算。

---

### Task 1: 指令树纯函数与类型

**Files:**
- Modify: `src/shared/types.ts`
- Create: `src/renderer/src/store/command-tree.ts`
- Test: `src/renderer/src/store/__tests__/command-tree.test.ts`

**Interfaces:**
- Produces（`command-tree.ts`，全部不可变，返回新树）：
  ```ts
  emptyTree(): QuickCommandTree
  walkFolders(tree, visit: (folder, depth, parentId: string | null) => void): void
  findCommand(tree, id): { command: QuickCommand; folderId: string | null } | null
  findFolder(tree, id): { folder: QuickCommandFolder; parentId: string | null } | null
  folderCommandIds(folder): string[]
  treeCommandIds(tree): string[]
  countCommands(tree): number
  insertCommand(tree, folderId: string | null, command): QuickCommandTree
  updateCommand(tree, id, patch: Partial<Pick<QuickCommand, 'name' | 'content'>>): QuickCommandTree
  removeCommand(tree, id): QuickCommandTree
  moveCommand(tree, id, folderId: string | null): QuickCommandTree
  insertFolder(tree, parentId: string | null, folder): QuickCommandTree
  renameFolder(tree, id, name): QuickCommandTree
  removeFolder(tree, id): QuickCommandTree      // 子项上移到父级，顺序不变
  setFolderOpen(tree, id, open): QuickCommandTree
  folderOptions(tree): { id: string; label: string }[]   // label 按层级缩进   
  filterTree(tree, query): QuickCommandTree     // 命中路径保留并强制展开
  folderVisibility(hidden: ReadonlySet<string>, folder): 'on' | 'off' | 'mixed'
  ```

- [ ] **Step 1: 写失败测试**（迁移另属 Task 2）

```ts
it('removeFolder 把命令与子文件夹上移到父级且顺序不变', () => {
  let t = emptyTree()
  t = insertFolder(t, null, { id: 'A', name: 'A', open: true, commands: [], folders: [] })
  t = insertFolder(t, null, { id: 'B', name: 'B', open: true, commands: [], folders: [] })
  t = insertCommand(t, 'A', { id: 'c1', name: '1', content: 'x' })
  t = insertCommand(t, 'A', { id: 'c2', name: '2', content: 'y' })
  t = insertFolder(t, 'A', { id: 'A1', name: 'A1', open: true, commands: [], folders: [] })
  const next = removeFolder(t, 'A')
  expect(next.folders.map(f => f.id)).toEqual(['B', 'A1'])
  expect(next.commands.map(c => c.id)).toEqual(['c1', 'c2'])
})

it('folderVisibility 区分 on/off/mixed', () => {
  const folder = { id: 'A', name: 'A', open: true, commands: [{ id: 'c1', name: '1', content: '' }, { id: 'c2', name: '2', content: '' }], folders: [] }
  expect(folderVisibility(new Set(), folder)).toBe('on')
  expect(folderVisibility(new Set(['c2']), folder)).toBe('mixed')
  expect(folderVisibility(new Set(['c1', 'c2']), folder)).toBe('off')
})
```

- [ ] **Step 2: 跑测试确认失败** — `npx vitest run src/renderer/src/store/__tests__/command-tree.test.ts`，预期模块不存在。
- [ ] **Step 3: 实现** —— 递归 map/重建，删除文件夹时把 `commands`/folders 拼到父级数组尾部；`filterTree` 命中时保留祖先并置 `open: true`。
- [ ] **Step 4: 跑测试通过**。
- [ ] **Step 5: 提交** `feat: add immutable command tree helpers`。

### Task 2: 主进程存储与迁移

**Files:** Modify `src/main/store/tab-store.ts`、`src/shared/types.ts`（`PersistedTab.hiddenCommandIds?`）；Create `src/main/store/command-store.ts`；Test `src/main/store/__tests__/command-migration.test.ts`

**Interfaces:**
- Produces: `migrateLegacyQuickSend(legacy: { items: QuickSendItem[]; groups: QuickSendGroup[] }): QuickCommandTree`、`getCommandTree(): QuickCommandTree`、`saveCommandTree(tree): void`、`getMeta()/setMeta()`。

- [ ] **Step 1: 写失败测试** — 旧数据 `{groups:[{id:'g1',name:'Modbus'}], items:[{id:'i1',...,groupId:'g1'},{id:'i2',...无 groupId}]}` → `folders[0].id==='g1' && commands[0].id==='i1' && tree.commands[0].id==='i2'`；空数据 → `{version:2,commands:[],folders:[]}`。
- [ ] **Step 2: 确认失败**。
- [ ] **Step 3: 实现** —— `commandTree` 不写进 defaults；`ensureCommandTree()` 读 `meta.commandTreeVersion !== 2` 才迁移并写标记。
- [ ] **Step 4: 通过**。 **Step 5: 提交**。

### Task 3: renderer store（树 + 每连接可见性 + 落盘）

**Files:** Modify `src/renderer/src/store/tab-store.ts`、`src/shared/types.ts`（`TabState.hiddenCommandIds`）、`src/renderer/src/env.d.ts`；Test `src/renderer/src/store/__tests__/tab-store.test.ts`

**Interfaces:** 消费 Task 1/2；产出 actions：`addCommand`、`updateCommand`、`removeCommand`、`addFolder`、`renameFolder`、`removeFolder`、`setFolderOpen`、`toggleCommandVisible`、`setFolderVisible`、`showAllCommands`、`loadCommands`。

- [ ] **Step 1: 写失败测试** — 两个标签的 hidden 集合互不影响；删除命令清理所有标签；`persistTabs` 带上 `hiddenCommandIds`。
- [ ] **Step 2: 确认失败**。 **Step 3: 实现**（`persistTabs` 增字段；`loadCommandTree` 走 `window.electronAPI.commands`）。 **Step 4: 通过**。 **Step 5: 提交**。

### Task 4: 无边框窗口 + 平台信息

**Files:** Modify `src/main/index.ts`、`src/shared/ipc-channels.ts`、`src/main/ipc/ipc-router.ts`、`src/preload/index.ts`、`src/renderer/src/env.d.ts`；Create `src/renderer/src/components/layout/WindowControls.tsx`

- [ ] **Step 1: 实现** — `titleBarStyle:'hidden'`；win/linux `titleBarOverlay {color:'#ffffff',symbolColor:'#1d1d1f',height:46}`；mac `hiddenInset` + `trafficLightPosition{x:14,y:17}`；IPC `WINDOW_MINIMIZE/TOGGLE_MAXIMIZE/CLOSE`；preload 暴露 `platform`。
- [ ] **Step 2: 兜底组件** — `windowControlsOverlay?.visible !== true` 时渲染三颗按钮。
- [ ] **Step 3: 构建验证** `npm run build`。 **Step 4: 提交**。

### Task 5: 标题栏 + 连接胶囊

**Files:** Create `components/layout/TitleBar.tsx/.css`、`components/connections/ConnRail.tsx`；Modify `ui-store.ts`（`hiddenConnIds` + localStorage `netassist.hiddenConns`）、`Icons.tsx`（`eye`/`eye-off`）。

- [ ] **Step 1: 实现** — 46px 条；左品牌、`连接 2/3 ⌄`、胶囊条（横向滚动、拖拽排序、双击/F2 改名、空态虚线胶囊）、右设置。
- [ ] **Step 2: 组件测试** — 点击胶囊切连接；改名提交写回 title。 **Step 3: 提交**。

### Task 6: 连接浮层

**Files:** Create `components/connections/ConnPanel.tsx/.css`、`hooks/useAnchoredPanel.ts`；Modify `ui-store.ts`（`connPanelOpen` 与互斥）。

- [ ] **Step 1: 实现** — 头部/搜索/批量/分组/行（眼睛+关闭）/底部提示；外部点击与 Esc 关闭。
- [ ] **Step 2: 组件测试** — 眼睛切换固定、当前连接禁用、搜索过滤、批量按钮。 **Step 3: 提交**。

### Task 7: 快捷指令栏 + 抽屉

**Files:** Create `components/quick-send/CmdBar.tsx/.css`、`CmdDrawer.tsx`；Modify `SendPanel.tsx`（`cmp-chips` → `<CmdBar/>`）、`ui-store.ts`（`cmdDrawerOpen`）。

- [ ] **Step 1: 实现** — 折叠头计数/作用域/设置入口/+；抽屉车道 chip、▶ 立即发、三种空态；`Ctrl+K`。
- [ ] **Step 2: 测试** — chip 填入、`▶` 未连接 toast、空态文案。 **Step 3: 提交**。

### Task 8: 快捷指令设置浮层 + 两个弹窗

**Files:** Create `components/quick-send/CmdPanel.tsx/.css`、`CommandModal.tsx`、`FolderModal.tsx`；Modify `ui-store.ts`（`commandModal` / `folderModal`）。

- [ ] **Step 1: 实现** — 树行（文件夹三态 + `⋯` 菜单；命令 眼睛+▶+铅笔；根层「未分组」小节）、搜索、全部显示、两弹窗（含删除确认）。
- [ ] **Step 2: 测试** — 三态切换、铅笔进入编辑、文件夹删除确认后子项在父级。 **Step 3: 提交**。

### Task 9: 拆除侧栏与旧组件

**Files:** Modify `MainLayout.tsx`、`settings-schema.ts`（删 `quickTagsCount`）、`base.css`、`MainLayout.css`；Delete `Sidebar.tsx/.css`、`TabBar.tsx/.css`、`QuickSendPanel.tsx/.css`。

- [ ] **Step 1: 实现** — `MainLayout` = TitleBar + workspace + 浮层；tabs 为空只渲染 Welcome。
- [ ] **Step 2: 清理** — 删 `sidebarCollapsed/sidebarFilter/quickSendModalOpen` 及其用法；修 `sendpanel-render.test.tsx` 与 `ui-store.test.ts`。
- [ ] **Step 3: 全量测试** `npx vitest run`。 **Step 4: 提交**。

### Task 10: 回归与验收

- [ ] **Step 1:** `npx vitest run` 全绿。 **Step 2:** `npm run build` 通过。 **Step 3:** 规格 §12 手工清单逐条走（Windows 窗口按钮、改名、拖拽、可见性、文件夹增删改、Ctrl+K/Esc）。 **Step 4: 提交**。
