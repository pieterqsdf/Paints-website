export default function PublicPage({eyebrow,title,text,children}){return <main className="public-page"><header><small>{eyebrow}</small><h1>{title}</h1><p>{text}</p></header>{children}</main>}
