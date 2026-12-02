import { ChevronLeft, ChevronRight } from 'lucide-react'

export function ListPagination({ page, pages, total, onChange }: {
  page: number
  pages: number
  total: number
  onChange: (page: number) => void
}) {
  if (!total) return null
  return <nav className="list-pagination" aria-label="Paginação da lista">
    <span role="status">Exibindo {(page - 1) * 50 + 1}–{Math.min(page * 50, total)} de {total}</span>
    <div>
      <button className="icon-button" aria-label="Página anterior" disabled={page === 1} onClick={() => onChange(page - 1)}><ChevronLeft size={17}/></button>
      <span>Página {page} de {pages}</span>
      <button className="icon-button" aria-label="Próxima página" disabled={page === pages} onClick={() => onChange(page + 1)}><ChevronRight size={17}/></button>
    </div>
  </nav>
}
