import { useState } from 'react'
import type { QuickCommandFolder } from '../../../shared/types'
import { useTabStore } from '../../store/tab-store'
import { useUiStore, type FolderModalTarget } from '../../store/ui-store'
import { findFolder, folderOptions } from '../../store/command-tree'
import Modal from '../common/Modal'

export default function FolderModal(): JSX.Element | null {
  const target = useUiStore((s) => s.folderModal)
  if (!target) return null
  return <FolderModalBody key={`${target.mode}-${target.folderId ?? 'new'}`} target={target} />
}

function FolderModalBody({ target }: { target: FolderModalTarget }): JSX.Element {
  const tree = useTabStore((s) => s.commandTree)
  const addFolder = useTabStore((s) => s.addFolder)
  const renameFolder = useTabStore((s) => s.renameFolder)
  const removeFolder = useTabStore((s) => s.removeFolder)
  const close = useUiStore((s) => s.closeFolderModal)
  const showToast = useUiStore((s) => s.showToast)

  const found = target.folderId ? findFolder(tree, target.folderId) : null
  const folder: QuickCommandFolder | null = found?.folder ?? null
  const [name, setName] = useState(folder?.name ?? '')
  const [parentId, setParentId] = useState(target.parentId ?? '')
  const options = folderOptions(tree)

  if (target.mode === 'delete') {
    const commandCount = folder ? countCommands(folder) : 0
    const folderCount = folder ? folder.folders.length : 0
    return (
      <Modal
        title={`删除文件夹「${folder?.name ?? ''}」？`}
        sub={`其中 ${commandCount} 条指令、${folderCount} 个子文件夹将移到上一级。`}
        onClose={close}
        actions={
          <>
            <button className="btn btn-ghost" onClick={close}>取消</button>
            <button className="btn btn-danger" onClick={() => {
              if (target.folderId) removeFolder(target.folderId)
              showToast('文件夹已删除，内容已移到上一级')
              close()
            }}>删除</button>
          </>
        }
      >
        <p className="modal-sub" style={{ marginBottom: 0 }}>指令不会被删除，删除后仍可在快捷栏使用。</p>
      </Modal>
    )
  }

  const renaming = target.mode === 'rename'
  const submit = (): void => {
    if (!name.trim()) return
    if (renaming && target.folderId) renameFolder(target.folderId, name.trim())
    else addFolder(name.trim(), parentId || null)
    showToast(renaming ? '文件夹已重命名' : '已创建文件夹')
    close()
  }

  return (
    <Modal
      title={renaming ? '重命名文件夹' : '新建文件夹'}
      sub={renaming ? undefined : '选择放在根层还是某个文件夹下面。'}
      onClose={close}
      actions={
        <>
          <button className="btn btn-ghost" onClick={close}>取消</button>
          <button className="btn btn-dark" onClick={submit}>保存</button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="folder-name">文件夹名称</label>
        <input id="folder-name" className="input" value={name} placeholder="例如：Modbus 指令" autoFocus
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') submit() }} />
      </div>
      {!renaming && (
        <div className="field">
          <label htmlFor="folder-parent">父文件夹</label>
          <select id="folder-parent" className="modal-select" value={parentId} onChange={(e) => setParentId(e.target.value)}>
            <option value="">根层</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
      )}
    </Modal>
  )
}

function countCommands(folder: QuickCommandFolder): number {
  return folder.commands.length + folder.folders.reduce((n, f) => n + countCommands(f), 0)
}
