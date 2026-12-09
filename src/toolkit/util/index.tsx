import { CodeGenerator, CssGenerator, PasswordGenerator } from './generators'
import { FileTool, UnitTool } from './misc-tools'
import type { Language } from './shared'
import TextTools from './text-tools'
import './util.css'

export default function UtilityTool({ id, lang }: { id: string; lang: Language }) {
  switch (id) {
    case 'css-gradient': case 'box-shadow':
      return <CssGenerator key={id} id={id} lang={lang} />
    case 'qr-create': case 'barcode':
      return <CodeGenerator key={id} id={id} lang={lang} />
    case 'qr-read': case 'zip-create': case 'zip-open': case 'checksum':
      return <FileTool key={id} id={id} lang={lang} />
    case 'password':
      return <PasswordGenerator lang={lang} />
    case 'unit-converter':
      return <UnitTool lang={lang} />
    default:
      return <TextTools key={id} id={id} lang={lang} />
  }
}
