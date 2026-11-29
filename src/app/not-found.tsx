import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty">
      <b>Sahifa topilmadi</b>
      <Link className="link" href="/" style={{ marginTop: 12 }}>
        Bosh sahifaga qaytish
      </Link>
    </div>
  );
}
