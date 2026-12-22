/**
 * Deux outils WebMCP : l'agent du visiteur, dans son navigateur, lit la liste des leviers, les règle
 * et reçoit les résultats du moteur. Rien ne quitte le navigateur par le site : les outils lisent et
 * règlent la page ouverte, comme le ferait le visiteur. Sans navigateur qui gère WebMCP, ce module
 * ne fait rien.
 *
 * La norme est un brouillon. La forme suivie est celle que Chrome livre (`document.modelContext`,
 * propriétés à plat) ; celle du texte du W3C (`window.toolManager`) n'a pas de navigateur.
 *
 * Le panneau des leviers porte en plus une déclaration dans le HTML (`components/PanneauLeviers.tsx`) :
 * la forme déclarative de WebMCP, lisible sans exécuter le script.
 *
 * Les déclarations sont écrites en clair dans l'appel, sans rien de calculé : un lecteur du code
 * servi, humain ou robot, y lit le nom, la description et les entrées de chaque outil. Les leviers,
 * eux, ne sont pas recopiés dans le schéma : `lister_leviers` les donne depuis `leviers.ts`.
 */
import { useCallback, useEffect } from "react";
import { ANNEE_DEFAUT, ANNEES, lireAnnee } from "./annee";
import {
	GROUPES,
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

/** Ce qu'un agent doit savoir pour régler une réforme : chaque levier, ses bornes et le sens de sa valeur. */
function catalogue(groupe?: string) {
	return {
		leviers: LEVIERS.filter((l) => !groupe || l.groupe === groupe).map((l) => ({
			id: l.id,
			groupe: l.groupe,
			label: l.label,
			effet: l.aide,
			min: l.min,
			max: l.max,
			pas: l.pas,
			loiActuelle:
				l.defaut === null
					? "selon la génération"
					: { valeur: l.defaut, enClair: l.affiche(l.defaut) },
			echelle: {
				[l.min]: l.affiche(l.min),
				[l.max]: l.affiche(l.max),
			},
		})),
		groupes: GROUPES.map((g) => ({ id: g.id, label: g.label })),
		programmes: SCENARIOS.map((s) => {
			const p = programmeDe(s.id);
			return {
				id: s.id,
				titre: s.titre,
				texte: s.texte,
				...(p ? { candidats: attribution(p) } : {}),
			};
		}),
		annees: [...ANNEES],
		anneeParDefaut: ANNEE_DEFAUT,
	};
}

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
}

/**
 * Applique des réglages à la page et renvoie leurs effets, tels qu'un outil les rend à l'agent.
 * `ignores` : ce que l'agent a demandé et qui n'a pas été retenu.
 */
export function useSimulation() {
	const { remplacer, setAnnee, demander } = useScenario();
	return useCallback(
		async (reglages: Reglages, annee: number, ignores: string[] = []) => {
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
		},
		[remplacer, setAnnee, demander],
	);
}

/** Déclare les outils tant que la page est ouverte. N'affiche rien. */
export function AgentTools() {
	const simulate = useSimulation();
	useEffect(() => {
		const fin = new AbortController();
		const execute = (input: Input = {}) => {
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
			return simulate(reglages, lireAnnee({ annee: input.annee }), ignores);
		};
		const options = { signal: fin.signal };
		try {
			const context = document.modelContext;
			if (!context?.registerTool) return;
			const registered = [
				context.registerTool(
					{
						name: "lister_leviers",
						description:
							"Liste les leviers d'une réforme des retraites en France que nos-retraites.app sait simuler : identifiant, effet, bornes, valeur de la loi actuelle et sens de l'échelle. Donne aussi les programmes de la présidentielle de 2027 et les autres pistes du débat qui peuvent servir de point de départ, et les années que l'on peut regarder. À appeler avant simuler_reforme.",
						inputSchema: {
							type: "object",
							properties: {
								groupe: {
									type: "string",
									description:
										"Facultatif : ne lister que les leviers de ce groupe, par son identifiant (par exemple age, calcul, financement).",
								},
							},
						},
						annotations: { readOnlyHint: true },
						execute: async (input: { groupe?: string } = {}) =>
							catalogue(input.groupe),
					},
					options,
				),
				context.registerTool(
					{
						name: "simuler_reforme",
						description:
							"Simule une réforme des retraites en France avec nos-retraites.app et renvoie ses effets, comparés à la loi actuelle la même année : solde du système tous régimes, dépenses, ressources, âge moyen de départ, pensions. La réforme s'applique à partir de 2028, à ceux qui ne sont pas encore partis. La page affiche le scénario demandé, et le résultat donne une adresse qui le rouvre. Ce sont des ordres de grandeur issus d'une simulation, pas une prévision : les écarts avec la loi actuelle sont plus fiables que les montants. L'outil ne recommande aucune réforme et n'estime pas la pension d'une personne réelle.",
						inputSchema: {
							type: "object",
							properties: {
								reglages: {
									type: "object",
									description:
										"Les leviers à déplacer : identifiant du levier, puis sa valeur. Identifiants, bornes et échelles : voir lister_leviers. Un levier absent garde la loi actuelle ; un objet vide simule la loi actuelle. Une valeur hors bornes ou un levier inconnu est ignoré et signalé dans le résultat.",
									additionalProperties: { type: "number" },
								},
								programme: {
									type: "string",
									description:
										"Facultatif : identifiant d'un programme de 2027 ou d'une piste du débat qui sert de point de départ, que les réglages viennent ensuite modifier. Identifiants : voir lister_leviers.",
								},
								annee: {
									type: "integer",
									description:
										"Facultatif : année regardée, parmi celles que donne lister_leviers.",
								},
							},
							required: ["reglages"],
						},
						execute,
					},
					options,
				),
			];
			// Un refus du navigateur (cadre tiers, nom déjà pris) ne doit rien casser dans la page.
			for (const r of registered) if (r instanceof Promise) r.catch(() => {});
		} catch {}
		return () => fin.abort();
	}, [simulate]);
	return null;
}
