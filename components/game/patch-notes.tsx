"use client";

import { useState } from "react";

const PATCH_NOTES = [
  {
    version: "Ver.1",
    title: "오픈 베타",
    content: "FLYMAN X 오픈 베타 버전입니다. 추후 업데이트를 지속할 예정입니다. 재밌게 즐겨주세요!",
    contact: "semin7301@gmail.com",
  },
];

export function PatchNoteIcon() {
  return <svg viewBox="0 0 24 24" width="24" height="24" shapeRendering="crispEdges" aria-hidden="true">
    <path fill="#75401d" d="M4 1h14v3h3v19H4z" />
    <path fill="#f5b83f" d="M5 2h12v3h3v16H5z" />
    <path fill="#ffe393" d="M7 4h9v3h3v12H7z" />
    <path fill="#b56b2b" d="M9 9h8v2H9zm0 4h8v2H9zm0 4h5v1H9z" />
    <path fill="#d85d35" d="M8 2h4v6l-2-2-2 2z" />
  </svg>;
}

export function PatchNotes() {
  const [selected, setSelected] = useState(0);
  const note = PATCH_NOTES[selected];
  return <div className="patch-notes-body">
    <nav className="patch-bookmarks" aria-label="패치 버전 선택">
      {PATCH_NOTES.map((entry, index) => <button key={entry.version} type="button"
        aria-pressed={selected === index} onClick={() => setSelected(index)}>{entry.version}</button>)}
    </nav>
    <article className="patch-note-content">
      <h3>{note.title}</h3>
      <p>{note.content}</p>
      <p className="patch-contact">문의 : <a href={`mailto:${note.contact}`}>{note.contact}</a></p>
    </article>
  </div>;
}
