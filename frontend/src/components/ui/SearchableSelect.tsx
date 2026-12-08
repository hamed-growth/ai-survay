import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'

export type SearchableOption = [value: string, label: string, disabled?: boolean]

export function SearchableSelect({
  label,
  placeholder,
  value,
  options,
  onChange,
  name,
}: {
  label?: string
  placeholder: string
  value: string
  options: SearchableOption[]
  onChange: (value: string) => void
  name?: string
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const selected = options.find(([id]) => id === value)
  const normalizedQuery = query.trim().normalize('NFKC').toLocaleLowerCase('fa')
  const matches = options.filter(([, optionLabel]) => optionLabel.normalize('NFKC').toLocaleLowerCase('fa').includes(normalizedQuery))

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return <div className="searchable-select" ref={container}>
    {name && <input type="hidden" name={name} value={value} />}
    <button className="field-input select-trigger" type="button" aria-label={label ? `${label}: ${selected?.[1] ?? placeholder}` : undefined} onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open} aria-required={name ? true : undefined}>{selected?.[1] ?? placeholder}</button>
    {open && <div className="select-popover"><label className="select-search"><Search size={14} /><input autoFocus aria-label={`جستجوی ${label ?? 'گزینه‌ها'}`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجو…" /></label><div role="listbox" aria-label={label ?? 'گزینه‌ها'}>{matches.map(([id, optionLabel, disabled]) => <button type="button" role="option" aria-selected={value === id} disabled={Boolean(disabled)} key={id} onClick={() => { onChange(id); setOpen(false); setQuery('') }}>{optionLabel}</button>)}{!matches.length && <span className="select-no-results">موردی پیدا نشد</span>}</div><button type="button" className="clear-selection" onClick={() => { onChange(''); setOpen(false); setQuery('') }}>پاک‌کردن انتخاب</button></div>}
  </div>
}
