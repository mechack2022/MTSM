import { Icon } from '@/components/subjects/ui'
import { SECTION_META, type Section } from '@/lib/subjects/types'

/** One tab per section, with a short note under each name. */
export function SectionTabs(props: { tabs: { section: Section; note: string; warn?: boolean }[]; value: Section; onChange: (s: Section) => void }) {
  return (
    <div role="tablist" className="grid grid-cols-2 lg:grid-cols-4 gap-2">
      {props.tabs.map((t) => {
        const on = t.section === props.value
        return (
          <button key={t.section} type="button" role="tab" aria-selected={on} onClick={() => props.onChange(t.section)}
            className={`text-left rounded-xl px-4 py-3 ring-1 transition-colors ${on ? 'bg-blue-50 ring-blue-500' : 'bg-white ring-slate-200 hover:bg-slate-50'}`}>
            <span className={`flex items-center gap-2 text-sm font-semibold ${on ? 'text-blue-800' : 'text-slate-900'}`}>
              <Icon name={SECTION_META[t.section].icon} className="text-[18px]" /> {SECTION_META[t.section].title}
            </span>
            <span className={`block text-xs mt-0.5 ${t.warn ? 'text-amber-700' : 'text-slate-500'}`}>{t.note}</span>
          </button>
        )
      })}
    </div>
  )
}
