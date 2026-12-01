import { useRef } from 'react'

export function About() {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  return <>
    <button type="button" ref={trigger} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>说明</button>
    <dialog ref={dialog} aria-labelledby="about-title" onClose={() => trigger.current?.focus()}>
      <h2 id="about-title">装机台说明</h2>
      <p>这是一个三维装机练习台。你可以从安装 CPU 一直练到开机自检。</p>
      <p>内容由 AI 对照硬件说明书交叉审查，没有经过人工审核。实物操作请以你自己硬件的说明书为准。</p>
      <p>本练习台与各硬件品牌无关。手机也能用，电脑操作更顺手。</p>
      <button type="button" autoFocus onClick={() => dialog.current?.close()}>关闭</button>
    </dialog>
  </>
}
