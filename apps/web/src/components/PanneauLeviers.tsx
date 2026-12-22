import { type FormEvent, useEffect, useRef, useState } from "react";
import {
	GROUPES,
	type GroupeId,
	LEVIERS,
	type Levier,
	lireReglages,
} from "../leviers";
import { useScenario } from "../scenario";
import { useSimulation } from "../webmcp";
import { Attribution, ChoixScenario } from "./ChoixScenario";
import { Icon } from "./Icons";
import { TermesEnClair } from "./Termes";

/**
 * Le plus long texte qu'un levier peut afficher : il réserve la largeur de la valeur, pour que
 * l'intitulé ne change pas de ligne pendant un réglage.
 */
const PLUS_LONGS = new Map<string, string>();
function plusLong(levier: Levier): string {
	let texte = PLUS_LONGS.get(levier.id);
	if (texte === undefined) {
		texte = levier.defaut === null ? "Loi actuelle" : "";
		const pas = Math.max(levier.pas, (levier.max - levier.min) / 2000);
		for (let v = levier.min; v <= levier.max + 1e-9; v += pas) {
			const t = levier.affiche(Math.round(v / levier.pas) * levier.pas);
			if (t.length > texte.length) texte = t;
		}
		PLUS_LONGS.set(levier.id, texte);
	}
	return texte;
}

/** Où se tient le curseur d'un levier que personne n'a réglé. */
const repos = (l: Levier) => l.defaut ?? l.repos ?? l.min;

/** Ce qu'un agent lit d'un curseur : le sens de ses valeurs, que le curseur seul ne dit pas. */
const pourAgent = (l: Levier) =>
	`${l.label} : de ${l.min} (${l.affiche(l.min)}) à ${l.max} (${l.affiche(l.max)}). Loi actuelle : ${
		l.defaut === null
			? "selon la génération, garder la valeur en place"
			: l.defaut
	}.`;

/** Ce qu'un envoi du formulaire par un agent ajoute à l'événement (WebMCP, forme déclarative). */
type AgentSubmit = SubmitEvent & {
	agentInvoked?: boolean;
	respondWith?: (reponse: Promise<unknown>) => void;
};

function CurseurLevier({ levier }: { levier: Levier }) {
	const { reglages, regler } = useScenario();
	const valeur = reglages[levier.id];
	const modifie = valeur !== undefined;
	const position = valeur ?? repos(levier);
	const texte =
		modifie || levier.defaut !== null
			? levier.affiche(position)
			: "Loi actuelle";
	const id = `levier-${levier.id}`;
	// L'aide ne s'ouvre qu'à la demande : rien ne bouge au survol ni pendant un réglage.
	const [aide, setAide] = useState(false);
	return (
		<div className={modifie ? "levier modifie" : "levier"}>
			<div className="levier-tete">
				<label htmlFor={id}>{levier.label}</label>
				<output htmlFor={id} className="num">
					<span className="reserve" aria-hidden="true">
						{plusLong(levier)}
					</span>
					{texte}
				</output>
			</div>
			<div className="levier-corps">
				<input
					id={id}
					name={levier.id}
					{...{ toolparamdescription: pourAgent(levier) }}
					type="range"
					min={levier.min}
					max={levier.max}
					step={levier.pas}
					value={position}
					onChange={(e) => regler(levier.id, Number(e.target.value))}
					aria-valuetext={texte}
				/>
				<button
					type="button"
					className="mini"
					onClick={() => setAide(!aide)}
					aria-expanded={aide}
					aria-controls={`${id}-aide`}
					aria-label={`Explication de « ${levier.label} »`}
				>
					<Icon name="info" size={18} />
				</button>
				<button
					type="button"
					className="mini"
					onClick={() => regler(levier.id, null)}
					disabled={!modifie}
					aria-label={`Remettre « ${levier.label} » à la loi actuelle`}
				>
					<Icon name="retour" size={16} />
				</button>
			</div>
			<p className="levier-aide" id={`${id}-aide`} hidden={!aide}>
				{levier.aide}
				{levier.termes.length > 0 && <TermesEnClair termes={levier.termes} />}
			</p>
		</div>
	);
}

export function PanneauLeviers() {
	const { reglages, remplacer, modifies, annee } = useScenario();
	const simulate = useSimulation();
	// Personne n'envoie ce formulaire à la main : les curseurs agissent seuls. Un agent, lui, remplit
	// les champs puis l'envoie, et attend les effets en réponse.
	const repondre = (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const envoi = e.nativeEvent as AgentSubmit;
		if (!envoi.agentInvoked || !envoi.respondWith) return;
		const saisie = new FormData(e.currentTarget);
		const demandes: Record<string, number> = {};
		for (const l of LEVIERS) {
			const v = Number(saisie.get(l.id));
			// Un curseur resté au repos n'est pas un réglage : sa valeur dépend parfois de la génération.
			if (reglages[l.id] !== undefined || v !== repos(l)) demandes[l.id] = v;
		}
		envoi.respondWith(simulate(lireReglages(demandes), annee));
	};
	const touches = GROUPES.filter((g) =>
		LEVIERS.some((l) => l.groupe === g.id && reglages[l.id] !== undefined),
	).map((g) => g.id);
	// Un groupe s'ouvre quand un de ses leviers vient d'être réglé, mais seul l'utilisateur le
	// referme : un groupe déjà touché qu'il a refermé ne se rouvre pas quand il règle ailleurs.
	const [ouverts, setOuverts] = useState<GroupeId[]>(() => ["age", ...touches]);
	const cle = touches.join(" ");
	const dejaTouches = useRef(cle);
	useEffect(() => {
		const avant = dejaTouches.current.split(" ");
		dejaTouches.current = cle;
		const nouveaux = (cle ? (cle.split(" ") as GroupeId[]) : []).filter(
			(id) => !avant.includes(id),
		);
		if (nouveaux.length > 0)
			setOuverts((o) => [...new Set([...o, ...nouveaux])]);
	}, [cle]);
	return (
		<aside className="panneau" aria-label="Leviers du scénario">
			<form
				className="panneau-leviers"
				onSubmit={repondre}
				{...{
					toolname: "regler_les_leviers",
					tooldescription:
						"Règle les leviers d'une réforme des retraites en France sur nos-retraites.app et renvoie ses effets comparés à la loi actuelle : solde du système, dépenses, ressources, âge moyen de départ, pensions. Chaque champ est un curseur : ne changer que ceux de la réforme voulue. Ce sont des ordres de grandeur issus d'une simulation, pas une prévision.",
					toolautosubmit: "",
				}}
			>
				<div className="panneau-tete">
					<strong>Votre scénario</strong>
					<button
						type="button"
						className="reset"
						onClick={() => remplacer({})}
						disabled={modifies === 0}
					>
						<Icon name="retour" size={16} />
						<span>Loi actuelle</span>
					</button>
				</div>
				<div className="panneau-depart">
					<label htmlFor="depart">Partir d'un programme ou d'une piste</label>
					<ChoixScenario id="depart" loi="La loi actuelle" />
					<Attribution />
				</div>
				{GROUPES.map((g) => {
					const leviers = LEVIERS.filter((l) => l.groupe === g.id);
					const changes = leviers.filter(
						(l) => reglages[l.id] !== undefined,
					).length;
					return (
						<details
							key={g.id}
							open={ouverts.includes(g.id)}
							onToggle={(e) => {
								const ouvert = e.currentTarget.open;
								setOuverts((o) =>
									o.includes(g.id) === ouvert
										? o
										: ouvert
											? [...o, g.id]
											: o.filter((id) => id !== g.id),
								);
							}}
						>
							<summary>
								<Icon name={g.icone} size={20} />
								<span>{g.label}</span>
								{changes > 0 && <em className="num">{changes}</em>}
							</summary>
							{g.note && <p className="groupe-note">{g.note}</p>}
							{g.resume && (
								<p className="groupe-resume num">{g.resume(reglages)}</p>
							)}
							{leviers.map((l) => (
								<CurseurLevier key={l.id} levier={l} />
							))}
						</details>
					);
				})}
			</form>
		</aside>
	);
}
