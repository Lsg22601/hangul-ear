// Рисунки для тренажёра счётных слов (сетка 64×64).
const PICS = {
  cat: '<path d="M12 60V30L9 8l14 10h14L51 8l-3 22v30z" fill="#e59a4f"/><path d="M34 60V42h14v18z" fill="#c97d35"/><circle cx="23" cy="30" r="3" fill="#222"/><circle cx="37" cy="30" r="3" fill="#222"/><path d="m27 36h6l-3 4z" fill="#7a2f3d"/>',
  dog: '<path d="M16 60V22q14-12 30 0v38z" fill="#c99a6b"/><path d="M16 20Q4 22 7 44q8 0 10-12zM46 20q12 2 9 24-8 0-10-12z" fill="#7d5333"/><circle cx="25" cy="30" r="3" fill="#222"/><circle cx="38" cy="30" r="3" fill="#222"/><ellipse cx="31.500" cy="39" rx="5" ry="3.500" fill="#222"/>',
  fish: '<path d="M6 33q20-24 40 0-20 24-40 0z" fill="#4aa8d8"/><path d="m43 33 15-13v26z" fill="#2f86b5"/><circle cx="17" cy="30" r="3" fill="#fff"/><circle cx="17" cy="30" r="1.500" fill="#222"/><path d="M28 24q6 9 0 18" stroke="#2f86b5" stroke-width="2" fill="none"/>',
  apple: '<path d="M32 20c-10-8-24 0-22 16 2 14 12 24 22 19 10 5 20-5 22-19 2-16-12-24-22-16z" fill="#e5484d"/><path d="M32 20q0-8 4-13" stroke="#7d5333" stroke-width="3.500" fill="none"/><path d="M36 13q6-9 15-5-4 9-15 5z" fill="#3ccf8e"/>',
  chair: '<path d="M16 6h6v52h-6zM42 32h6v26h-6z" fill="#a8703f"/><path d="M16 10h22v18H16zM16 32h34v8H16z" fill="#c98a52"/>',
  person: '<circle cx="32" cy="18" r="11" fill="#f0c8a0"/><path d="M20 18q0-14 12-14t12 14q-6-6-12-6t-12 6z" fill="#3a2a22"/><path d="M12 60q0-26 20-26t20 26z" fill="#6c8cff"/>',
  cup: '<path d="M44 28h6q8 0 8 9t-9 10h-6" fill="none" stroke="#6c8cff" stroke-width="5"/><path d="M8 22h38v26q0 10-10 10H18Q8 58 8 48z" fill="#6c8cff"/><ellipse cx="27" cy="22" rx="19" ry="5" fill="#5a3422"/><path d="M21 13q-4-5 0-10M32 13q-4-5 0-10" stroke="#9aa0b2" stroke-width="2.500" fill="none"/>',
  bottle: '<path d="M26 4h12v7H26z" fill="#2f6fd0"/><path d="M26 11h12v8q8 5 8 14v23q0 4-4 4H22q-4 0-4-4V33q0-9 8-14z" fill="#8cc8ee"/><path d="M18 36h28v12H18z" fill="#fff"/><path d="M18 40h28v4H18z" fill="#2f6fd0"/>',
  book: '<path d="M10 8h40v50H10z" fill="#ff5c8a"/><path d="M10 8h9v50h-9z" fill="#c93a66"/><path d="M25 18h19v6H25zM25 28h13v4H25z" fill="#fff"/><path d="M12 53h38v5H12z" fill="#fff"/>',
  photo: '<path d="M6 10h52v44H6z" fill="#fff" stroke="#9aa0b2" stroke-width="2"/><path d="M11 15h42v28H11z" fill="#8cc8ee"/><path d="m11 43 14-16 10 10 7-6 11 12z" fill="#3a9d6c"/><circle cx="43" cy="22" r="4" fill="#ffc35c"/>',
  car: '<path d="M4 44V32l9-3 8-13h22l9 13 8 3v12z" fill="#e5484d"/><path d="m18 29 6-9h7v9zM35 20h6l6 9H35z" fill="#cfe9f8"/><circle cx="18" cy="45" r="7" fill="#2a2f3e"/><circle cx="47" cy="45" r="7" fill="#2a2f3e"/><circle cx="18" cy="45" r="3" fill="#c8ccd8"/><circle cx="47" cy="45" r="3" fill="#c8ccd8"/>',
  shirt: '<path d="M22 8q10 8 20 0l18 10-6 14-8-4v32H18V28l-8 4-6-14z" fill="#3ccf8e"/><path d="M22 8q10 8 20 0l-3 6q-7 4-14 0z" fill="#23996a"/>',
  shoes: '<path d="M4 18h13q2 14 13 16v10H4z" fill="#6c8cff"/><path d="M4 42h26v5H4z" fill="#fff" stroke="#9aa0b2"/><path d="M34 26h13q2 14 13 16v10H34z" fill="#6c8cff"/><path d="M34 50h26v5H34z" fill="#fff" stroke="#9aa0b2"/>',
  flower: '<path d="M32 28v33" stroke="#3a9d6c" stroke-width="4"/><path d="M32 52q3-13 15-13-1 13-15 13z" fill="#3ccf8e"/><g fill="#ff8fae"><circle cx="32" cy="12" r="8"/><circle cx="43" cy="20" r="8"/><circle cx="39" cy="32" r="8"/><circle cx="25" cy="32" r="8"/><circle cx="21" cy="20" r="8"/></g><circle cx="32" cy="23" r="7" fill="#ffc35c"/>',
  tree: '<path d="M27 38h10v23H27z" fill="#8a5a36"/><circle cx="32" cy="18" r="15" fill="#3a9d6c"/><circle cx="19" cy="30" r="12" fill="#3a9d6c"/><circle cx="45" cy="30" r="12" fill="#2f8459"/>',
};
export const hasPic = (name) => !!PICS[name];

export default function CountPic({ name, n }) {
  return (
    <div className="count-pic">
      {Array.from({ length: n }, (_, i) => <svg key={i} viewBox="0 0 64 64" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PICS[name] }} />)}
    </div>
  );
}
