"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { RELEASES } from "./releases";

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
  const scroll = useRef<HTMLDivElement>(null);
  const note = RELEASES[selected];
  return <div className="patch-notes-body">
    <nav className="patch-bookmarks" aria-label="패치 버전 선택">
      {RELEASES.map((entry, index) => <button key={entry.version} type="button"
        aria-pressed={selected === index} onClick={() => {
          setSelected(index);
          if (scroll.current) scroll.current.scrollTop = 0;
        }}>Ver.{entry.version}</button>)}
    </nav>
    <div className="patch-note-scroll" ref={scroll} tabIndex={0} aria-label="패치 내용">
    <article className="patch-note-content">
      <h3>{note.title}</h3>
      {note.cards.slice().sort((a, b) =>
        ["상향", "하향", "개선"].indexOf(a.status ?? "") - ["상향", "하향", "개선"].indexOf(b.status ?? "")
      ).map(card => <section className="patch-entry" key={card.title}>
        {card.image && <div className="patch-entry-image">
          <Image src={`/game/pixel/${card.image}.png`} width={64} height={64} alt="" unoptimized />
        </div>}
        <div className="patch-entry-text">
          {card.status && <div className="patch-entry-heading"><h4>{card.title}</h4>
            <span className={`patch-status status-${card.status === "상향" ? "up" : card.status === "하향" ? "down" : "improved"}`}>{card.status}</span>
          </div>}
          <p>{card.description}</p>
        </div>
      </section>)}
      <p className="patch-contact">문의 : <a href="mailto:semin7301@gmail.com">semin7301@gmail.com</a></p>
    </article>
    </div>
  </div>;
}
