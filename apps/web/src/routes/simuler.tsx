import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChoixAnnee } from "../components/ChoixAnnee";
import { Distributions } from "../components/Distributions";
import { DureesDeRetraite } from "../components/DureesDeRetraite";
import { Equation } from "../components/Equation";
import { GainsPertes } from "../components/GainsPertes";
import { Icon } from "../components/Icons";
import { Info } from "../components/Info";
import { PanneauLeviers } from "../components/PanneauLeviers";
import { Trajectoires } from "../components/Trajectoires";
import { decimal, ecart, entier, euros } from "../format";
import { LECTURE_OFFICIELLE, type Lecture } from "../lecture";
import { useScenario } from "../scenario";
import { pageHead } from "../site";
import type { ResultatLeger } from "../worker/protocole";

export const Route = createFileRoute("/simuler")({
	head: () => pageHead("/simuler"),
	component: Simuler,
});

const points = (n: number) => `${entier(n)} ${n >= 2 ? "points" : "point"}`;
const annees = (n: number) => `${decimal(n)} ${n >= 2 ? "ans" : "an"}`;

/**
 * Sur téléphone les résultats sont loin sous les curseurs : ce bandeau reste en bas de l'écran et
 * dit tout de suite ce que le réglage change, ou que le calcul tourne. Un appui mène aux résultats.
 */
function Bilan() {
	const { reference, courant, annee, calcul, modifies } = useScenario();
	const md = courant ? courant.systeme.solde / 1e9 : null;
	const loi = reference ? reference.systeme.solde / 1e9 : null;
	const d = md !== null && loi !== null ? md - loi : 0;
	return (
		<a href="#solde" className="bilan" aria-live="polite">
			{calcul && <span className="tourne" aria-hidden="true" />}
			<span className="num">
				{md === null ? (
					"Calcul en cours…"
				) : (
					<>
						<small>
							En {annee}
							{calcul ? ", calcul en cours…" : ""}
						</small>
						<strong>
							{md < -0.5
								? `manque ${entier(-md)} Md€`
								: md > 0.5
									? `excédent de ${entier(md)} Md€`
									: "à l'équilibre"}
						</strong>
						{modifies > 0 && !calcul && (
							<em className={d >= 0.5 ? "mieux" : d <= -0.5 ? "pire" : ""}>
								{Math.abs(d) < 0.5
									? "comme la loi actuelle"
									: `${entier(Math.abs(d))} Md€ de ${d > 0 ? "moins" : "plus"} que la loi`}
							</em>
						)}
					</>
				)}
			</span>
			<span className="voir">
				Résultats
				<Icon name="fleche" size={16} />
			</span>
		</a>
	);
}

function Simuler() {
	const { reference, courant, ecarts, reglages, modifies, annee, calcul } =
		useScenario();
	// Une seule lecture du solde pour toute la page : courbes, cumul et équilibre de l'année.
	const [lecture, setLecture] = useState<Lecture>(LECTURE_OFFICIELLE);
	// Les titres et les légendes s'affichent sans attendre le moteur ; seuls les chiffres attendent.
	const pret = reference && courant ? { reference, courant } : null;
	return (
		<main className="atelier">
			<PanneauLeviers />
			<Bilan />
			<div className={calcul ? "etabli calcul" : "etabli"} id="resultats">
				{calcul && (
					<output className="en-calcul">
						<span className="tourne" aria-hidden="true" />
						Calcul en cours…
					</output>
				)}
				<div className="titre-page titre-info">
					<h1>Créer sa réforme</h1>
					<Info label="Ce que montre cette page">
						Votre scénario s'applique à partir de 2028, à ceux qui ne sont pas
						encore partis à la retraite. Tout est comparé à ce que donnerait la
						loi actuelle la même année.
					</Info>
				</div>

				<section className="bloc">
					<div className="titre-info">
						<h2>La projection jusqu'en 2070</h2>
						<Info label="Les hypothèses de la projection">
							La population suit les projections de l'Insee, les salaires
							progressent de 0,7 % par an au-dessus des prix. Tous les montants
							sont en euros de 2026. Le trait vertical marque 2028
							{modifies > 0 ? ", le pointillé la loi actuelle" : ""}.
						</Info>
					</div>
					{pret ? (
						<Trajectoires lecture={lecture} onLecture={setLecture} />
					) : (
						<Attente />
					)}
				</section>

				<section className="bloc">
					<h2>La durée de la retraite</h2>
					<p className="sub">Selon le niveau de pension, en moyenne</p>
					{pret ? <DureesDeRetraite /> : <Attente />}
				</section>

				<div className="detail-annee">
					<h2>Une année en détail</h2>
					<ChoixAnnee />
				</div>

				<section className="bloc">
					<h2>L'équation des retraites en {annee}</h2>
					<p className="sub">
						Tous régimes confondus. Les termes encadrés sont ceux que vos
						réglages modifient.
					</p>
					{pret ? (
						<Equation
							reference={pret.reference}
							courant={pret.courant}
							reglages={reglages}
							lecture={lecture}
						/>
					) : (
						<Attente />
					)}
				</section>

				<section className="bloc">
					<h2>La répartition des salaires et des pensions</h2>
					<p className="sub">
						{modifies > 0 && " Le trait noir rappelle la loi actuelle."}
					</p>
					{pret ? (
						<Distributions
							reference={pret.reference}
							courant={pret.courant}
							compare={modifies > 0}
						/>
					) : (
						<Attente />
					)}
				</section>

				<div className="duo">
					<section className="bloc card pleine">
						<h3>Gagnants et perdants parmi les retraités de {annee}</h3>
						{ecarts && <GainsPertes ecarts={ecarts} />}
					</section>
					<section className="bloc card pleine">
						<h3>Femmes et hommes</h3>
						{pret && (
							<TableSexe reference={pret.reference} courant={pret.courant} />
						)}
					</section>
				</div>

				<section className="bloc">
					<h2>En résumé pour l'année {annee}</h2>
					<div className="faits">
						<Fait
							valeur={pret && `${decimal(pret.courant.ageMoyenDepart)} ans`}
							ecart={
								pret &&
								ecart(
									pret.courant.ageMoyenDepart,
									pret.reference.ageMoyenDepart,
									annees,
									0.05,
								)
							}
							legende="âge moyen de départ"
						/>
						<Fait
							valeur={
								pret &&
								`${entier(pret.courant.partRetraitesSexagenaires * 100)} %`
							}
							ecart={
								pret &&
								ecart(
									pret.courant.partRetraitesSexagenaires * 100,
									pret.reference.partRetraitesSexagenaires * 100,
									points,
									0.5,
								)
							}
							legende="des 60 à 69 ans sont à la retraite"
						/>
						<Fait
							valeur={
								pret && `${entier(pret.courant.parts.tauxPleinParAge * 100)} %`
							}
							ecart={
								pret &&
								ecart(
									pret.courant.parts.tauxPleinParAge * 100,
									pret.reference.parts.tauxPleinParAge * 100,
									points,
									0.5,
								)
							}
							legende="attendent l'âge du taux plein automatique, faute de durée"
						/>
						<Fait
							valeur={
								pret &&
								`${entier(pret.courant.parts.minimumContributif * 100)} %`
							}
							ecart={
								pret &&
								ecart(
									pret.courant.parts.minimumContributif * 100,
									pret.reference.parts.minimumContributif * 100,
									points,
									0.5,
								)
							}
							legende="touchent le minimum contributif"
						/>
					</div>
				</section>

				<aside className="note">
					<Icon name="attention" />
					<p>
						<strong>Le modèle a des limites.</strong> Les carrières sont
						inventées et réglées sur les données publiques de l'Insee, de la
						Drees et du Conseil d'orientation des retraites. Seuls les salariés
						du privé et les fonctionnaires sont simulés ; les autres régimes
						suivent les projections du COR.{" "}
						<Link to="/modele" search={(x) => x}>
							Explorer les limites du modèle
						</Link>
					</p>
				</aside>
			</div>
		</main>
	);
}

/** La place d'un graphique tant que le moteur calcule. */
function Attente() {
	return <div className="histo attente" style={{ height: 240 }} />;
}

/** Un chiffre et sa légende ; `valeur` nulle tant que le moteur calcule. */
function Fait(props: {
	valeur: string | null;
	ecart: string | null;
	legende: string;
}) {
	return (
		<div className="fait">
			<strong className="num">
				{props.valeur ?? "…"}
				{props.ecart && <em>{props.ecart}</em>}
			</strong>
			<span>{props.legende}</span>
		</div>
	);
}

function TableSexe({
	reference,
	courant,
}: {
	reference: ResultatLeger;
	courant: ResultatLeger;
}) {
	const lignes = [
		{ nom: "Femmes", c: courant.parSexe.F, r: reference.parSexe.F },
		{ nom: "Hommes", c: courant.parSexe.H, r: reference.parSexe.H },
	];
	const rapport = (x: ResultatLeger) =>
		x.parSexe.H.pensionMoyenne
			? (x.parSexe.F.pensionMoyenne / x.parSexe.H.pensionMoyenne) * 100
			: 0;
	return (
		<>
			<table className="table">
				<thead>
					<tr>
						<th />
						<th>Pension moyenne</th>
						<th>Pension médiane</th>
						<th>Âge de départ</th>
					</tr>
				</thead>
				<tbody>
					{lignes.map((l) => (
						<tr key={l.nom}>
							<th>{l.nom}</th>
							<Cellule
								valeur={euros(l.c.pensionMoyenne)}
								ecart={ecart(l.c.pensionMoyenne, l.r.pensionMoyenne, euros, 5)}
							/>
							<Cellule
								valeur={euros(l.c.pensionMediane)}
								ecart={ecart(l.c.pensionMediane, l.r.pensionMediane, euros, 5)}
							/>
							<Cellule
								valeur={`${decimal(l.c.ageMoyenDepart)} ans`}
								ecart={ecart(
									l.c.ageMoyenDepart,
									l.r.ageMoyenDepart,
									annees,
									0.05,
								)}
							/>
						</tr>
					))}
				</tbody>
			</table>
			<p className="gains-note">
				La pension moyenne des femmes vaut{" "}
				<strong className="num">{entier(rapport(courant))} %</strong> de celle
				des hommes
				{Math.abs(rapport(courant) - rapport(reference)) >= 0.5 &&
					`, contre ${entier(rapport(reference))} % avec la loi actuelle`}
				.
			</p>
		</>
	);
}

function Cellule({ valeur, ecart: e }: { valeur: string; ecart: string }) {
	return (
		<td className="num">
			{valeur}
			{e && <em>{e}</em>}
		</td>
	);
}
