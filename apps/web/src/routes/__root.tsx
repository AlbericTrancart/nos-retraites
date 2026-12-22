import {
	createRootRoute,
	HeadContent,
	Link,
	Outlet,
	Scripts,
	useLocation,
} from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ANNEE_DEFAUT, lireAnnee } from "../annee";
import "@fontsource-variable/figtree";
import "@fontsource-variable/fraunces";
import { Icon, type IconName } from "../components/Icons";
import { lireReglages, type Reglages } from "../leviers";
import { ScenarioProvider, useScenario } from "../scenario";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
	validateSearch: (
		search: Record<string, unknown>,
	): Reglages & { annee?: number } => {
		const annee = lireAnnee(search);
		return annee === ANNEE_DEFAUT
			? lireReglages(search)
			: { ...lireReglages(search), annee };
	},
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: "Simulateur de réformes de retraite" },
			{
				name: "description",
				content:
					"Un simulateur citoyen et open source du système de retraite français.",
			},
			{ name: "theme-color", content: "#FAF7F2" },
		],
		links: [
			{ rel: "stylesheet", href: appCss },
			{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
			{
				rel: "icon",
				type: "image/png",
				sizes: "32x32",
				href: "/favicon-32.png",
			},
			{ rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
		],
	}),
	shellComponent: RootDocument,
	component: Racine,
	notFoundComponent: () => (
		<main className="wrap">
			<h2>Cette page n'existe pas</h2>
			<p className="sub">
				<Link to="/">Revenir à l'accueil</Link>
			</p>
		</main>
	),
});

const PAGES: {
	to:
		| "/scenarios"
		| "/simuler"
		| "/moi"
		| "/decisions"
		| "/carrieres"
		| "/modele";
	label: string;
	icone: IconName;
}[] = [
	{ to: "/scenarios", label: "Programmes", icone: "urne" },
	{ to: "/simuler", label: "Simuler", icone: "curseurs" },
	{ to: "/moi", label: "Et moi ?", icone: "population" },
	{ to: "/decisions", label: "Décisions", icone: "tableau" },
	{ to: "/carrieres", label: "Carrières", icone: "carriere" },
	{ to: "/modele", label: "Modèle", icone: "modele" },
];

/** Copie un texte, y compris là où le presse-papiers moderne manque (page servie sans HTTPS). */
async function copier(texte: string) {
	try {
		await navigator.clipboard.writeText(texte);
	} catch {
		const zone = document.createElement("textarea");
		zone.value = texte;
		zone.style.position = "fixed";
		zone.style.opacity = "0";
		document.body.append(zone);
		zone.select();
		document.execCommand("copy");
		zone.remove();
	}
}

/** Copie l'adresse de la page avec le scénario en cours. */
function CopierLien() {
	const { reglages, annee } = useScenario();
	const [copie, setCopie] = useState(false);
	const copierLien = async () => {
		// Reconstruite depuis le scénario : l'adresse affichée suit les réglages avec un léger retard.
		const parametres = new URLSearchParams(
			Object.entries(reglages).map(([k, v]) => [k, String(v)]),
		);
		if (annee !== ANNEE_DEFAUT) parametres.set("annee", String(annee));
		const suite = parametres.size > 0 ? `?${parametres}` : "";
		await copier(
			`${window.location.origin}${window.location.pathname}${suite}`,
		);
		setCopie(true);
		setTimeout(() => setCopie(false), 2000);
	};
	return (
		<button
			type="button"
			className={copie ? "copier-lien copie" : "copier-lien"}
			onClick={copierLien}
			aria-label="Partager ma réforme"
			data-bulle={copie ? "Lien copié" : "Partager"}
		>
			<Icon name={copie ? "fait" : "lien"} size={16} />
			{/* Les deux libellés occupent la même case : le bouton ne change pas de largeur. */}
			<span className="mots">
				<span aria-hidden={copie}>Partager</span>
				<span aria-hidden={!copie}>Lien copié</span>
			</span>
			<span className="sr" aria-live="polite">
				{copie ? "Lien copié" : ""}
			</span>
		</button>
	);
}

function Entete() {
	const { modifies, remplacer } = useScenario();
	// Sur téléphone la navigation défile : la page ouverte doit rester visible.
	const nav = useRef<HTMLElement>(null);
	const { pathname } = useLocation();
	// biome-ignore lint/correctness/useExhaustiveDependencies: recentre à chaque changement de page
	useEffect(() => {
		const n = nav.current;
		const actif = n?.querySelector<HTMLElement>(".actif");
		if (!n || !actif) return;
		n.scrollLeft =
			actif.offsetLeft - n.offsetLeft - (n.clientWidth - actif.offsetWidth) / 2;
	}, [pathname]);
	return (
		<header className="top">
			<Link to="/" search={(s) => s} className="mark">
				<svg width="26" height="26" viewBox="5 5 22 22" aria-hidden="true">
					<g fill="none" strokeWidth="6" strokeLinecap="round">
						<path
							d="M10 16a6.500 6.500 0 0 1 13 0v7.500"
							stroke="var(--retraites)"
						/>
						<path d="M10 11v12.500" stroke="var(--cotisants)" />
					</g>
				</svg>
				<b>
					nos-retraites<span>.app</span>
				</b>
			</Link>
			<nav aria-label="Pages" ref={nav}>
				{PAGES.map((p) => (
					<Link
						key={p.to}
						to={p.to}
						search={(s) => s}
						activeProps={{ className: "actif" }}
					>
						<Icon name={p.icone} size={18} />
						{p.label}
					</Link>
				))}
			</nav>
			<div className="outils">
				{modifies > 0 && (
					<button
						type="button"
						className="etat-scenario"
						onClick={() => remplacer({})}
						data-bulle="Réinitialiser : revenir à la loi actuelle"
						aria-label={`Revenir à la loi actuelle : ${modifies} ${modifies > 1 ? "réglages modifiés" : "réglage modifié"}`}
					>
						<Icon name="retour" size={16} />
						<span className="num">{modifies}</span>
					</button>
				)}
				<CopierLien />
			</div>
		</header>
	);
}

function Racine() {
	return (
		<ScenarioProvider>
			<Entete />
			<Outlet />
			<footer className="pied">
				<p>
					Version de travail : les règles de calcul sont celles de la loi, la
					population simulée reste approximative.{" "}
					<Link to="/modele" search={(s) => s}>
						Vérifiez les limites du modèle
					</Link>
					. Ce site n'est pas un service public et ne remplace pas votre relevé
					de carrière. Le code est libre :{" "}
					<a href="https://github.com/waltoss/nos-retraites">
						github.com/waltoss/nos-retraites
					</a>
					.
				</p>
			</footer>
		</ScenarioProvider>
	);
}

function RootDocument({ children }: { children: React.ReactNode }) {
	return (
		<html lang="fr">
			<head>
				<HeadContent />
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	);
}
