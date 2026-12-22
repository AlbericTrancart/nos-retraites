/**
 * Un outil WebMCP : l'agent du visiteur, dans son navigateur, règle les leviers et reçoit les
 * résultats du moteur. Rien ne quitte le navigateur par le site : l'outil lit et règle la page
 * ouverte, comme le ferait le visiteur. Sans navigateur qui gère WebMCP, ce module ne fait rien.
 *
 * La norme est un brouillon et les navigateurs divergent : le point d'entrée et la forme de l'outil
 * diffèrent entre le texte du W3C (`window.toolManager`, propriétés sous `naturalLanguageProperties`)
 * et Chrome (`document.modelContext`, propriétés à plat). L'outil se déclare dans la forme de celui des
 * deux que le navigateur offre.
 */
import { useEffect } from "react";
import { ANNEE_DEFAUT, ANNEES, lireAnnee } from "./annee";
import {
	LEVIER,
	LEVIERS,
	type LevierId,
	lireReglages,
	type Reglages,
	versScenario,
} from "./leviers";
import { useScenario } from "./scenario";
import { attribution, programmeDe, SCENARIOS } from "./scenarios";
import type { ResultatLeger } from "./worker/protocole";

const DESCRIPTION = `Simule une réforme des retraites en France avec nos-retraites.app et renvoie ses effets, comparés à la loi actuelle la même année : solde du système tous régimes, dépenses, ressources, âge moyen de départ, pensions. La réforme s'applique à partir de 2028, à ceux qui ne sont pas encore partis. La page affiche le scénario demandé, et le résultat donne une adresse qui le rouvre. Ce sont des ordres de grandeur issus d'une simulation, pas une prévision : les écarts avec la loi actuelle sont plus fiables que les montants. L'outil ne recommande aucune réforme et n'estime pas la pension d'une personne réelle.`;

/** Les leviers tels que le schéma les décrit : bornes, sens de la valeur, droit en vigueur. */
const reglagesSchema = {
	type: "object",
	description:
		"Les leviers à déplacer, par identifiant. Un levier absent garde la loi actuelle. Un objet vide simule la loi actuelle.",
	additionalProperties: false,
	properties: Object.fromEntries(
		LEVIERS.map((l) => [
			l.id,
			{
				type: "number",
				minimum: l.min,
				maximum: l.max,
				multipleOf: l.pas,
				description: `${l.label}. ${l.aide} Loi actuelle : ${
					l.defaut === null
						? "selon la génération"
						: `${l.defaut} (${l.affiche(l.defaut)})`
				}. Échelle : ${l.min} veut dire « ${l.affiche(l.min)} », ${l.max} veut dire « ${l.affiche(l.max)} ».`,
			},
		]),
	),
};

const inputSchema = {
	type: "object",
	additionalProperties: false,
	properties: {
		reglages: reglagesSchema,
		programme: {
			type: "string",
			enum: SCENARIOS.map((s) => s.id),
			description: `Point de départ facultatif : un programme de 2027 ou une piste du débat, que « reglages » vient ensuite modifier. ${SCENARIOS.map(
				(s) => {
					const p = programmeDe(s.id);
					return `${s.id} : ${s.titre}${p ? ` (${attribution(p)})` : ""}`;
				},
			).join(" ; ")}.`,
		},
		annee: {
			type: "integer",
			enum: [...ANNEES],
			description: `Année regardée. Par défaut ${ANNEE_DEFAUT}.`,
		},
	},
};

const outputSchema = { type: "object" };

interface Input {
	reglages?: Record<string, unknown>;
	programme?: string;
	annee?: unknown;
}

const milliards = (euros: number) => Math.round(euros / 1e8) / 10;
const arrondi = (v: number, decimales: number) =>
	Math.round(v * 10 ** decimales) / 10 ** decimales;

/** Une grandeur dans le scénario, avec la loi actuelle et l'écart entre les deux. */
function compare(
	courant: ResultatLeger,
	reference: ResultatLeger,
	lire: (r: ResultatLeger) => number,
) {
	const scenario = lire(courant);
	const loiActuelle = lire(reference);
	return {
		scenario,
		loiActuelle,
		ecart: arrondi(scenario - loiActuelle, 2),
	};
}

function report(
	reglages: Reglages,
	ignores: string[],
	annee: number,
	reference: ResultatLeger,
	courant: ResultatLeger,
) {
	const parametres = new URLSearchParams(
		Object.entries(reglages).map(([k, v]) => [k, String(v)]),
	);
	if (annee !== ANNEE_DEFAUT) parametres.set("annee", String(annee));
	const suite = parametres.size > 0 ? `?${parametres}` : "";
	const cmp = (lire: (r: ResultatLeger) => number) =>
		compare(courant, reference, lire);
	return {
		annee,
		adresse: `${window.location.origin}/simuler${suite}`,
		reglages: (Object.entries(reglages) as [LevierId, number][]).map(
			([id, valeur]) => ({
				levier: id,
				label: LEVIER[id].label,
				valeur,
				enClair: LEVIER[id].affiche(valeur),
			}),
		),
		// Ce que l'agent a demandé et qui n'a pas été appliqué : levier inconnu ou valeur hors bornes.
		ignores,
		systeme: {
			unite: "milliards d'euros de 2026 par an, tous régimes",
			solde: cmp((r) => milliards(r.systeme.solde)),
			depenses: cmp((r) => milliards(r.systeme.depenses)),
			ressources: cmp((r) => milliards(r.systeme.ressources)),
			cotisations: cmp((r) => milliards(r.systeme.cotisations)),
			autresRessources: cmp((r) => milliards(r.systeme.autresRessources)),
			ecartDeSoldeCumuleJusquEn2070: {
				valeur: milliards(courant.cumulEquilibre),
				unite:
					"milliards d'euros de 2026, face à la loi actuelle, sans intérêts",
			},
		},
		personnes: {
			unite: "millions de personnes, tous régimes",
			cotisants: cmp((r) => arrondi(r.systeme.cotisants / 1e6, 2)),
			retraites: cmp((r) => arrondi(r.systeme.retraites / 1e6, 2)),
		},
		retraitesSimules: {
			unite:
				"parmi les carrières simulées ; âges en années, pensions brutes en euros de 2026 par mois",
			ageMoyenDepart: cmp((r) => arrondi(r.ageMoyenDepart, 2)),
			pensionMoyenne: cmp((r) => Math.round(r.pensions.resume.moyenne)),
			pensionMediane: cmp((r) => Math.round(r.pensions.resume.mediane)),
			pensionMoyenneFemmes: cmp((r) => Math.round(r.parSexe.F.pensionMoyenne)),
			pensionMoyenneHommes: cmp((r) => Math.round(r.parSexe.H.pensionMoyenne)),
			partAuMinimumContributif: cmp((r) =>
				arrondi(r.parts.minimumContributif, 3),
			),
		},
		limites:
			"Ordres de grandeur issus d'une simulation : carrières simulées, pas observées. Seuls les salariés du privé et les fonctionnaires sont simulés ; les autres régimes suivent les projections du Conseil d'orientation des retraites. Limites et écarts connus : https://nos-retraites.app/modele",
	};
}

type Register = (tool: object, options: { signal: AbortSignal }) => unknown;

declare global {
	interface Document {
		modelContext?: { registerTool?: Register };
	}
	interface Window {
		toolManager?: { registerTool?: Register };
	}
}

/** Déclare l'outil tant que la page est ouverte. N'affiche rien. */
export function AgentTools() {
	const { remplacer, setAnnee, demander } = useScenario();
	useEffect(() => {
		const fin = new AbortController();
		const execute = async (input: Input = {}) => {
			const demandes = input.reglages ?? {};
			const lus = lireReglages(demandes);
			const depart =
				SCENARIOS.find((s) => s.id === input.programme)?.reglages ?? {};
			const reglages: Reglages = { ...depart, ...lus };
			// Une valeur égale à la loi actuelle n'est pas un réglage, mais elle annule celle du programme de départ.
			const ignores: string[] = [];
			for (const [id, brut] of Object.entries(demandes)) {
				if (id in lus) continue;
				const l = LEVIER[id as LevierId];
				if (l && Number(brut) === l.defaut) delete reglages[l.id];
				else ignores.push(id);
			}
			const annee = lireAnnee({ annee: input.annee });
			remplacer(reglages);
			setAnnee(annee);
			const { reference, resultats } = await demander({
				type: "decisions",
				scenarios: [versScenario(reglages)],
				annee,
			});
			return report(
				reglages,
				ignores,
				annee,
				reference,
				resultats[0] as ResultatLeger,
			);
		};
		const options = { signal: fin.signal };
		// Les deux appels sont écrits en entier, nom compris : c'est ainsi qu'un lecteur du code servi,
		// humain ou robot, reconnaît une déclaration WebMCP.
		try {
			let registered: unknown;
			if (document.modelContext?.registerTool)
				registered = document.modelContext.registerTool(
					{
						name: "simuler_reforme",
						description: DESCRIPTION,
						inputSchema,
						outputSchema,
						execute,
					},
					options,
				);
			else if (window.toolManager?.registerTool)
				registered = window.toolManager.registerTool(
					{
						name: "simuler_reforme",
						naturalLanguageProperties: {
							description: DESCRIPTION,
							inputSchema,
							outputSchema,
						},
						execute,
					},
					options,
				);
			// Un refus du navigateur (cadre tiers, nom déjà pris) ne doit rien casser dans la page.
			if (registered instanceof Promise) registered.catch(() => {});
		} catch {}
		return () => fin.abort();
	}, [remplacer, setAnnee, demander]);
	return null;
}
