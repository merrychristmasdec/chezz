import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
export function Modal({title,children,close}:{title:string,children:ReactNode,close:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[])
  return <dialog ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();close()}} className="panel dialog">
    <div className="flex items-center justify-between gap-3 mb-5"><h2>{title}</h2><button aria-label="Close" className="icon" onClick={close}><X/></button></div>
    {children}
  </dialog>
}
