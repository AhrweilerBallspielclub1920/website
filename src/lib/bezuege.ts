import { getCollection } from 'astro:content';
import vorstand from '../data/vorstand.json';

export interface Bezug { href: string; titel: string; text: string; bild?: string }

// Stichwort im Artikel → passende Seite. Neue Themen einfach ergänzen.
const themen: { muster: RegExp; bezug: Bezug }[] = [
  { muster: /AhrtalCup/i, bezug: { href: '/ahrtalcup', titel: 'AhrtalCup', text: 'Unser Jugendturnier' } },
  { muster: /Ferienfreizeit/i, bezug: { href: '/jugend/ferienfreizeit', titel: 'Fußball-Ferienfreizeit', text: 'Training, Turniere und Spaß' } },
  { muster: /Fanshop|Fanartikel|Vereinsheim/i, bezug: { href: '/verein/vereinsheim', titel: 'Vereinsheim & Fanshop', text: 'Öffnungszeiten und Belegung' } },
  { muster: /Ehrenamt|ehrenamtlich|Helfer/i, bezug: { href: '/verein/ehrenamt', titel: 'Ehrenamtl-ICH', text: 'Mach mit beim ABC' } },
  { muster: /Nachwuchs|Jugendabteilung|Jugendarbeit|Jugendförderung|Jugendmannschaften/i, bezug: { href: '/jugend', titel: 'Unsere Jugend', text: 'So bilden wir aus' } },
  { muster: /Sponsor|Partner|Spende|Unterstützer/i, bezug: { href: '/sponsoren', titel: 'Sponsoren', text: 'Sie unterstützen den ABC' } },
  { muster: /Apollinaris|Kunstrasen|Mittelplatz|Westplatz/i, bezug: { href: '/verein/stadion', titel: 'Stadion & Plätze', text: 'Anfahrt und Plätze' } },
  { muster: /Vorstand|Präsident/i, bezug: { href: '/verein/vorstand', titel: 'Vorstand', text: 'Die Menschen hinter dem ABC' } }
];

const wort = (s: string) => new RegExp(`(?<![\\p{L}\\d])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'u');

/** Teams und Themen, um die es in einem Artikel geht: das eingetragene Team zuerst, dann alles, was im Text vorkommt. */
export async function bezuege(eintrag: any) {
  const teams = (await getCollection('teams')).sort((a, b) => a.data.reihenfolge - b.data.reihenfolge);
  const gruppen = (await getCollection('gruppen')).sort((a, b) => a.data.reihenfolge - b.data.reihenfolge);
  const d = eintrag.data;
  const text = `${d.title}\n${d.teaser}\n${eintrag.body ?? ''}`;

  const alsBezug = (t: any): Bezug => {
    const mehrere = teams.filter((x) => x.data.gruppe === t.data.gruppe).length > 1;
    return {
      href: `/mannschaften/${t.data.gruppe}${mehrere ? `#${t.id}` : ''}`,
      titel: t.data.name,
      text: t.data.liga ?? 'Team, Training und Kontakt',
      bild: t.data.bild
    };
  };

  const haupt = teams.find((t) => t.data.name === d.team);
  // Trainer des eigenen Teams und Vorstandsmitglieder sollen keine weiteren Teams nach sich ziehen
  const bekannt = new Set([...vorstand.mitglieder.map((m) => m.name), ...(haupt?.data.trainer ?? []).map((p: any) => p.name)]);
  const genannt = teams.filter((t) => t !== haupt && (
    wort(t.data.name).test(text) || t.data.trainer.some((p: any) => !bekannt.has(p.name) && wort(p.name).test(text))
  ));
  // Wochenrückblicke nennen viele Teams: dann lieber die Jahrgänge verlinken
  const teamLinks = genannt.length > 4
    ? gruppen.filter((g) => genannt.some((t) => t.data.gruppe === g.id)).map((g) => ({ href: `/mannschaften/${g.id}`, titel: g.data.name, text: 'Alle Teams' }))
    : genannt.map(alsBezug);

  const links = [...teamLinks, ...themen.filter((t) => t.muster.test(text)).map((t) => t.bezug)];
  if (vorstand.mitglieder.some((m) => wort(m.name).test(text)) && !links.some((l) => l.href === '/verein/vorstand')) {
    links.push(themen.find((t) => t.bezug.href === '/verein/vorstand')!.bezug);
  }
  // Nie leer: sonst führt der Bereich weiter
  if (!haupt && links.length === 0) links.push({ href: '/mannschaften', titel: 'Mannschaften', text: 'Alle Teams des ABC' });
  return { haupt: haupt ? alsBezug(haupt) : undefined, links };
}
