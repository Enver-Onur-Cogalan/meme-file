import { Check, FolderPlus, PenLine } from 'lucide-react'
import { useState } from 'react'
import { errorMessage, moveTagToGroup } from '../lib/actions'
import { useT } from '../lib/i18n'
import { useStore } from '../lib/store'
import { Button, DialogHeader, Modal } from './ui'

export function GroupDialog(): React.JSX.Element {
  const editor = useStore((s) => s.groupEditor)
  const close = useStore((s) => s.closeGroupEditor)
  return (
    <Modal open={!!editor} onClose={close} width={440}>
      {editor && <GroupBody key={editor.group?.id ?? 'new'} onClose={close} />}
    </Modal>
  )
}

function GroupBody({ onClose }: { onClose(): void }): React.JSX.Element {
  const t = useT()
  const { groupEditor, tagGroups } = useStore()
  const group = groupEditor?.group ?? null
  const [name, setName] = useState(group?.name ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Veritabanı "IRC" ile "irc"yi aynı sayar, Türkçe küçültme saymaz; ikisine de bakılır.
  const same = (a: string, b: string): boolean =>
    a.trim().toLocaleLowerCase('tr') === b.trim().toLocaleLowerCase('tr') ||
    a.trim().toLowerCase() === b.trim().toLowerCase()
  const duplicate =
    same(name, t('chipGroup.other')) ||
    tagGroups.some((item) => item.id !== group?.id && same(item.name, name))
  const invalid = !name.trim() || duplicate || saving

  const save = async (): Promise<void> => {
    if (invalid) return
    setSaving(true)
    try {
      if (group) {
        await window.api.renameTagGroup(group.id, name)
      } else {
        const created = await window.api.createTagGroup(name)
        if (groupEditor?.assignTag) await moveTagToGroup(groupEditor.assignTag.id, created.id)
      }
      onClose()
    } catch (e) {
      setError(errorMessage(e, t('chipGroup.saveFailed')))
      setSaving(false)
    }
  }

  return (
    <>
      <DialogHeader
        icon={group ? PenLine : FolderPlus}
        title={group ? t('chipGroup.renameTitle') : t('chipGroup.newTitle')}
        onClose={onClose}
      />
      <div className="flex flex-col gap-3 px-[22px] py-5">
        <input
          autoFocus
          value={name}
          maxLength={40}
          aria-label={t('chipEditor.name')}
          placeholder={t('chipGroup.placeholder')}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            setName(event.target.value)
            setError(null)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void save()
          }}
          className="h-11 rounded-xl border-2 border-line bg-surf px-3.5 text-[15px] font-semibold outline-none focus:border-text"
        />
        {(duplicate || error) && (
          <div role="alert" className="text-[13px] font-semibold text-sticker-red">
            {duplicate ? t('chipGroup.duplicate') : error}
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2.5 border-t-[1.5px] border-line px-[22px] py-4">
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="primary" icon={Check} disabled={invalid} onClick={() => void save()}>
          {group ? t('common.save') : t('chipGroup.create')}
        </Button>
      </div>
    </>
  )
}
