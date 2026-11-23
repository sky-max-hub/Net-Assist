import { useState } from 'react'
import type { QuickCommandFolder, QuickCommandTree } from '../../../shared/types'
import { useTabStore } from '../../store/tab-store'
import { useUiStore, type CommandModalTarget } from '../../store/ui-store'
import { findCommand, folderOptions } from '../../store/command-tree'
import Modal from '../common/Modal'
import CrPreservingEditor from '../common/CrPreservingEditor'

export default function CommandModal(): JSX.Element | null {
  const target = useUiStore((s) => s.commandModal)
  if (!target) return null
  return <CommandModalBody key={target.commandId ?? `new-${target.folderId ?? 'root'}`} target={target} />
}

function CommandModalBody({ target }: { target: CommandModalTarget }): JSX.Element {
  const tree: QuickCommandTree = useTabStore((s) => s.commandTree)
  const addCommand = useTabStore((s) => s.addCommand)
  const updateCommand = useTabStore((s) => s.updateCommand)
  const removeCommand = useTabStore((s) => s.removeCommand)
  const close = useUiStore((s) => s.closeCommandModal)
  const showToast = useUiStore((s) => s.showToast)

  const existing = target.commandId ? findCommand(tree, target.commandId) : null
  const editing = target.mode === 'edit' && !!existing

  const [name, setName] = useState(existing?.command.name ?? '')
  const [content, setContent] = useState(existing?.command.content ?? '')
  const [folderId, setFolderId] = useState(existing ? existing.folderId ?? '' : target.folderId ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const save = (): void => {
    if (!name.trim() || !content.trim()) {
      showToast('名称与内容不能为空')
      return
    }
    const dest = folderId || null
    if (editing && existing) {
      updateCommand(existing.command.id, { name: name.trim(), content, folderId: dest })
      showToast('已保存')
    } else {
      addCommand({ name: name.trim(), content, folderId: dest })
      showToast('已保存')
    }
    close()
  }

  const doDelete = (): void => {
    if (!existing) return
    if (!confirmDelete) { setConfirmDelete(true); return }
    removeCommand(existing.command.id)
    showToast('已删除')
    close()
  }

  const options: { id: string; label: string }[] = folderOptions(tree)
  const folders: QuickCommandFolder[] = tree.folders

  return (
    <Modal
      title={editing ? '编辑指令' : '新增指令'}
      sub="将常用指令保存到快捷发送，点击即可填入。"
      onClose={close}
      actions={
        <>
          {editing && (
            <button className={`btn ${confirmDelete ? 'btn-primary' : 'btn-danger'} ma-del`} onClick={doDelete}>
              {confirmDelete ? '确认删除' : '删除指令'}
            </button>
          )}
          <button className="btn btn-ghost" onClick={close}>取消</button>
          <button className="btn btn-dark" onClick={save}>保存</button>
        </>
      }
    >
      <div className="field">
        <label htmlFor="cmd-name">指令名称</label>
        <input id="cmd-name" className="input" value={name} placeholder="例如：读取保持寄存器"
          onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label>指令内容</label>
        <CrPreservingEditor initialValue={content} onChange={setContent}
          placeholder="支持文本与 HEX，如：01 03 00 00 00 0A C5 CD" />
      </div>
      <div className="field">
        <label htmlFor="cmd-folder">所属文件夹</label>
        <select id="cmd-folder" className="modal-select" value={folderId} onChange={(e) => setFolderId(e.target.value)}>
          <option value="">未分组（根层）</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </div>
      {folders.length === 0 && (
        <p className="modal-sub" style={{ marginBottom: 0 }}>还没有文件夹，指令会放在根层「未分组」。</p>
      )}
    </Modal>
  )
}
