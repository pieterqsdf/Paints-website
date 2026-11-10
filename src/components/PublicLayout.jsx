import { Link, Outlet } from 'react-router-dom';

export default function PublicLayout() {
  return (
    <>
      <header className="public-nav">
        <Link to="/" className="public-brand">
          <b>
            FIELDOPS <span>PAINTBALL</span>
          </b>
        </Link>

        <nav>
          <Link to="/producten">Materiaal</Link>
          <Link to="/standaard">Pakketten</Link>
          <Link to="/zelf-samenstellen">Zelf samenstellen</Link>
          <Link to="/evenement">Evenement</Link>
          <Link to="/admin">Backoffice</Link>
        </nav>
      </header>

      <Outlet />

      <footer className="public-footer">
        <div>
          <b>FieldOps Paintball Verhuur</b>
          <span>Paintballmateriaal voor groepen en evenementen</span>
        </div>
        <div className="footer-links">
          <Link to="/producten">Materiaal</Link>
          <Link to="/standaard">Pakketten</Link>
          <Link to="/evenement">Evenement aanvragen</Link>
        </div>
      </footer>
    </>
  );
}
