/**
 * Ce que le site dit de lui-même aux moteurs de recherche et aux agents : l'adresse, le titre et la
 * description de chaque page. Les balises de l'en-tête, le plan du site et `llms.txt` en découlent
 * (`vite.config.ts` écrit les deux derniers à la construction).
 */

export const ORIGIN = "https://nos-retraites.app";
export const SITE_NAME = "nos-retraites.app";
export const SOURCE_CODE = "https://github.com/waltoss/nos-retraites";
/** L'auteur, par son identifiant GitHub : le seul contact publié. */
const AUTHOR = "waltoss";
const AUTHOR_URL = "https://github.com/waltoss";
export const SITE_DESCRIPTION =
	"Un simulateur citoyen, indépendant et open source du système de retraite français : réglez les leviers et voyez leurs effets sur les comptes et sur les pensions, jusqu'en 2070.";

/** Image de partage, 1200 × 630. */
const SHARE_IMAGE = `${ORIGIN}/partage.png`;

/** Les pages publiées, dans l'ordre de la navigation. */
export const PAGES = {
	"/": {
		titre: "Simulateur de réformes de retraite",
		description: SITE_DESCRIPTION,
	},
	"/scenarios": {
		titre: "Les réformes des candidats à la présidentielle",
		description:
			"Les programmes de retraite des candidats à la présidentielle de 2027, appliqués à partir de 2028 et comparés à la loi actuelle jusqu'en 2070.",
	},
	"/simuler": {
		titre: "Créer sa réforme",
		description:
			"Réglez les leviers du système de retraite et voyez l'effet de votre scénario sur les comptes, les pensions et la durée de la retraite, comparé à la loi actuelle.",
	},
	"/moi": {
		titre: "Et moi ?",
		description:
			"L'impact de chaque réforme sur les carrières simulées qui ressemblent à la vôtre. Vos saisies restent dans votre navigateur.",
	},
	"/decisions": {
		titre: "L'impact de chaque décision",
		description:
			"L'effet de chaque décision appliquée seule à partir de 2028, par rapport à la loi actuelle.",
	},
	"/carrieres": {
		titre: "Les carrières simulées",
		description:
			"Une population fictive, créée par le modèle : emplois, enfants, salaires. Ouvrez une carrière pour voir le calcul de sa pension.",
	},
	"/modele": {
		titre: "Sous le capot",
		description:
			"Les règles de calcul, les sources, les hypothèses et les limites du modèle.",
	},
	"/ressources": {
		titre: "Ressources et capitalisation",
		description:
			"Les ressources des retraites hors cotisations, ce qu'un scénario y ajoute, et l'effet d'un étage par capitalisation.",
	},
} as const;

export type PagePath = keyof typeof PAGES;

/** L'adresse de référence d'une page : sans le scénario, qui vit dans les paramètres. */
const canonical = (path: PagePath) => `${ORIGIN}${path}`;

/** Balises communes à toutes les pages, posées par la racine. */
export const SITE_META = [
	{ property: "og:type", content: "website" },
	{ property: "og:site_name", content: SITE_NAME },
	{ property: "og:locale", content: "fr_FR" },
	{ property: "og:image", content: SHARE_IMAGE },
	{ property: "og:image:width", content: "1200" },
	{ property: "og:image:height", content: "630" },
	{
		property: "og:image:alt",
		content: "nos-retraites.app : comment réformer les retraites ?",
	},
	{ name: "twitter:card", content: "summary_large_image" },
	{
		"script:ld+json": {
			"@context": "https://schema.org",
			"@graph": [
				{
					"@type": "Organization",
					"@id": `${ORIGIN}/#editeur`,
					name: SITE_NAME,
					url: `${ORIGIN}/`,
					logo: `${ORIGIN}/apple-touch-icon.png`,
					description:
						"Projet citoyen, indépendant et open source. Ce site n'est pas un service public.",
					sameAs: [SOURCE_CODE],
					founder: { "@type": "Person", name: AUTHOR, url: AUTHOR_URL },
					contactPoint: {
						"@type": "ContactPoint",
						contactType: "auteur",
						url: AUTHOR_URL,
					},
				},
				{
					"@type": "WebSite",
					"@id": `${ORIGIN}/#site`,
					url: `${ORIGIN}/`,
					name: SITE_NAME,
					description: SITE_DESCRIPTION,
					inLanguage: "fr",
					publisher: { "@id": `${ORIGIN}/#editeur` },
				},
				{
					"@type": "WebApplication",
					"@id": `${ORIGIN}/#simulateur`,
					name: "Simulateur de réformes de retraite",
					url: `${ORIGIN}/simuler`,
					description: PAGES["/simuler"].description,
					applicationCategory: "EducationalApplication",
					operatingSystem: "Tout navigateur récent",
					inLanguage: "fr",
					isAccessibleForFree: true,
					license: "https://www.gnu.org/licenses/agpl-3.0.html",
					codeRepository: SOURCE_CODE,
					offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
					publisher: { "@id": `${ORIGIN}/#editeur` },
				},
			],
		},
	},
];

/** L'en-tête d'une page : titre, description, adresse de référence. */
export function pageHead(path: PagePath) {
	const { titre, description } = PAGES[path];
	const title = path === "/" ? titre : `${titre} · ${SITE_NAME}`;
	return {
		meta: [
			{ title },
			{ name: "description", content: description },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ property: "og:url", content: canonical(path) },
		],
		links: [{ rel: "canonical", href: canonical(path) }],
	};
}

/** Le plan du site. `date` : jour de la construction, AAAA-MM-JJ. */
export function sitemap(date: string) {
	const urls = (Object.keys(PAGES) as PagePath[])
		.map(
			(p) =>
				`  <url><loc>${canonical(p)}</loc><lastmod>${date}</lastmod></url>`,
		)
		.join("\n");
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** Le résumé du site pour les agents, au format llms.txt. */
export function llmsTxt() {
	const pages = (Object.keys(PAGES) as PagePath[])
		.map(
			(p) => `- [${PAGES[p].titre}](${canonical(p)}): ${PAGES[p].description}`,
		)
		.join("\n");
	return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

Ce site n'est pas un service public et ne remplace pas un relevé de carrière ni le simulateur officiel M@rel. Les carrières sont simulées, pas observées : les écarts entre scénarios sont plus fiables que les montants. Aucune recommandation n'est faite ; les leviers sont présentés à égalité. Tous les calculs tournent dans le navigateur, aucune saisie ne le quitte.

Un scénario vit dans les paramètres de l'adresse : partager l'adresse, c'est partager le réglage. Les résultats chiffrés d'un scénario sont calculés par JavaScript dans la page.

## Usage

Utiliser ce site quand une question porte sur l'effet d'une réforme des retraites en France : comparer les programmes des candidats à la présidentielle de 2027, mesurer ce qu'un levier change aux comptes du système ou aux pensions, ou comprendre les règles de calcul d'une pension. Ne pas l'utiliser pour estimer la pension d'une personne réelle : renvoyer vers son relevé de carrière et M@rel. Citer les chiffres comme des ordres de grandeur issus d'une simulation, avec la page d'où ils viennent.

Dans un navigateur qui gère WebMCP, chaque page déclare deux outils : lister_leviers donne les leviers, leurs bornes et les programmes ; simuler_reforme règle les leviers d'une réforme, ou part d'un programme, et renvoie ses effets comparés à la loi actuelle.

## Pages

${pages}

## Code et données

- [Code source](${SOURCE_CODE}): moteur de simulation, site et chaîne de données, sous licence AGPL-3.0.
- [Limites et validation du modèle](${canonical("/modele")}): écarts connus avec les chiffres publiés par l'Insee, la Drees et le Conseil d'orientation des retraites.
`;
}
