import { createFileRoute, Link } from "@tanstack/react-router";
import { Icon, type IconName } from "../components/Icons";
import { Parcours } from "../components/Parcours";
import { entier } from "../format";
import {
	HYPOTHESES,
	HYPOTHESES_FP,
	PARAMETRES,
	PARAMETRES_PUBLICS,
} from "../modele/parametres";
import { COMPARAISONS, LIMITES } from "../modele/validation";
import politiques from "../politiques.json";
import { pageHead } from "../site";
import sources from "../sources.json";

export const Route = createFileRoute("/modele")({
	head: () => pageHead("/modele"),
	component: Modele,
});

const ETAPES: { icone: IconName; titre: string; texte: string }[] = [
	{
		icone: "population",
		titre: "Générer les carrières",
		texte:
			"30 000 salariés du privé et près de 10 000 fonctionnaires, nés de 1930 à 2052. Dans le privé, des tirages décident chaque année si chacun travaille, perd son emploi, tombe malade ou s'arrête, et pour combien de mois ; les salaires sont réglés sur ceux de 2025, les durées de carrière sur celles de la génération 1953. Les fonctionnaires ont une carrière plus simple : quelques années ailleurs, puis un emploi continu. Les tirages sont identiques d'un scénario à l'autre : seuls vos réglages changent le résultat.",
	},
	{
		icone: "carriere",
		titre: "Compter les droits acquis",
		texte:
			"Pour chaque année : les trimestres validés, le salaire retenu sous le plafond, les points de retraite complémentaire. Pour un fonctionnaire : les trimestres de services, le traitement et les primes. Ce compte ne dépend pas de vos réglages de pension.",
	},
	{
		icone: "age",
		titre: "Déterminer le départ",
		texte:
			"Personne ne part avant l'âge légal, sauf carrière longue ou catégorie active de la fonction publique. Ensuite un tirage propre à chacun décide : partir pour inaptitude, accepter une décote, attendre le taux plein, ou continuer un peu. Les parts sont réglées sur les départs observés et ne changent pas quand les règles changent.",
	},
	{
		icone: "pension",
		titre: "Calculer la pension",
		texte:
			"Dans le privé, pension de base : salaire annuel moyen × taux × part de carrière validée ; pension complémentaire : points × valeur du point. Pour un fonctionnaire : traitement des six derniers mois × 75 % × part de carrière faite dans la fonction publique. Les règles sont celles du régime général, de l'Agirc-Arrco, de l'État et de la CNRACL.",
	},
	{
		icone: "tableau",
		titre: "Projeter jusqu'en 2070",
		texte:
			"Cotisants et retraités sont comptés en 2026, puis chaque année jusqu'en 2070 : la population suit la projection de l'Insee, les salaires celle du COR. Une réforme ne touche que ceux qui partent à partir de 2028.",
	},
];

const FAMILLES_POLITIQUES: Record<
	string,
	{ nom: string; unite: string; nature: string }
> = {
	accueilJeunesEnfants: {
		nom: "Places d'accueil des moins de 3 ans",
		unite: "pour 10 places de plus pour 100 enfants",
		nature:
			"Effet durable, le mieux établi (Allemagne, Norvège). Nul dans d'autres études.",
	},
	congeParental: {
		nom: "Congé parental mieux indemnisé",
		unite: "pour une réforme d'ampleur",
		nature:
			"Surtout des naissances avancées. Effet parfois négatif (Espagne, congé de paternité).",
	},
	aidesFinancieres: {
		nom: "Aides financières aux familles",
		unite: "pour un point de PIB par an",
		nature:
			"Hausse des naissances tant que l'aide est récente ; effet durable discuté.",
	},
};
const enfants = (x: number) =>
	x === 0
		? "aucun"
		: `+${x.toLocaleString("fr-FR", { minimumFractionDigits: 2 })}`;

function Modele() {
	return (
		<main className="wrap large">
			<div className="titre-page">
				<h1>Sous le capot</h1>
				<p className="sub">
					Les règles de calcul, les sources, les hypothèses et les limites du
					modèle.
				</p>
			</div>

			<p className="suite-lien">
				<Link to="/ressources" search={(x) => x}>
					Ressources hors cotisations et capitalisation
					<Icon name="fleche" size={18} />
				</Link>
			</p>

			<section className="bloc">
				<h2>Le parcours d'une personne simulée</h2>
				<p className="sub">
					Chaque année : salaire, cotisations par régime, droits acquis, puis
					pension versée par chaque régime.
				</p>
				<Parcours />
			</section>

			<section className="bloc">
				<h2>Les cinq étapes du calcul</h2>
				<ol className="etapes">
					{ETAPES.map((e) => (
						<li key={e.titre}>
							<Icon name={e.icone} size={26} />
							<strong>{e.titre}</strong>
							<p>{e.texte}</p>
						</li>
					))}
				</ol>
			</section>

			<section className="bloc">
				<h2>Comparaison avec les chiffres publiés</h2>
				<p className="sub">
					Le modèle est réglé sur les salaires et les durées de carrière
					publiés, puis il rejoue le passé, de 2010 à 2024. Lignes surlignées :
					écart de plus de 10 %, ou de plus de 5 points pour les parts.
				</p>
				{COMPARAISONS.map((c) => (
					<div key={c.titre} className="comparaison">
						<h3>{c.titre}</h3>
						<p className="reserve">{c.texte}</p>
						<table className="table">
							<thead>
								<tr>
									<th />
									<th>Observé</th>
									<th>Modèle</th>
									<th>Écart</th>
								</tr>
							</thead>
							<tbody>
								{c.lignes.map((l) => {
									const e = c.enPoints
										? l.modele - l.cible
										: (l.modele / l.cible - 1) * 100;
									const fort = Math.abs(e) > (c.enPoints ? 5 : 10);
									return (
										<tr key={l.nom} className={fort ? "change" : ""}>
											<th>{l.nom}</th>
											<td className="num">{c.format(l.cible)}</td>
											<td className="num">{c.format(l.modele)}</td>
											<td className="num">
												{e >= 0 ? "+" : "−"}
												{c.enPoints && Math.abs(e) < 1
													? Math.abs(e).toLocaleString("fr-FR", {
															minimumFractionDigits: 2,
															maximumFractionDigits: 2,
														})
													: entier(Math.abs(e))}{" "}
												{c.enPoints ? "pt" : "%"}
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
						<p className="reserve">Source : {c.source}</p>
					</div>
				))}
				<div className="comparaison">
					<h3>Règles de calcul</h3>
					<p className="reserve">
						Le Conseil d'orientation des retraites publie le taux de
						remplacement de carrières types. Pour la génération 1964, le moteur
						retrouve à moins de 2 % ceux du cadre et du non-cadre à carrière
						continue. Il s'en écarte sur les carrières interrompues : 12 % de
						trop après du chômage, 8 % de moins après un arrêt pour enfant.
					</p>
					<p className="reserve">
						Source : COR, rapport annuel de juin 2026, tableau 3.3.
					</p>
				</div>
			</section>

			<section className="bloc">
				<h2>Les paramètres tirés de la loi</h2>
				<p className="sub">
					Valeurs lues dans les textes et barèmes publics, avec le lien vers la
					source.
				</p>
				<table className="table sources">
					<tbody>
						{PARAMETRES.map((p) => {
							const s = sources[p.source];
							return (
								<tr key={p.nom}>
									<th>{p.nom}</th>
									<td className="num">{p.valeur}</td>
									<td>
										{s.url ? (
											<a
												href={s.url}
												title={s.source ?? undefined}
												rel="noreferrer"
											>
												{new URL(s.url).hostname.replace(/^www\./, "")}
											</a>
										) : (
											"source à compléter"
										)}
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
				<h3>Fonction publique</h3>
				<table className="table sources">
					<tbody>
						{PARAMETRES_PUBLICS.map((p) => (
							<tr key={p.nom}>
								<th>{p.nom}</th>
								<td className="num">{p.valeur}</td>
								<td>
									<a href={p.url} rel="noreferrer">
										{new URL(p.url).hostname.replace(/^www2?\./, "")}
									</a>
								</td>
							</tr>
						))}
					</tbody>
				</table>
				<p className="reserve">
					Règles de la fonction publique : lues sur les sites des régimes et
					dans le rapport annexé au budget, pas dans les textes de loi.
				</p>
				<p className="reserve">
					Retraite complémentaire avant 2019 : barèmes de l'Institut des
					politiques publiques, une source secondaire. L'historique officiel
					n'était pas accessible.
				</p>
			</section>

			<section className="bloc">
				<h2>Politiques familiales et natalité</h2>
				<p className="sub">
					Le groupe « Politiques familiales » traduit une politique en enfants
					par femme, d'après {politiques.etudes.length} évaluations de réformes
					menées à l'étranger. Aucune ne porte sur la France, où la natalité et
					l'accueil des jeunes enfants sont déjà parmi les plus élevés d'Europe
					: la transposition est une hypothèse.
				</p>
				<div className="defile">
					<table className="table large">
						<thead>
							<tr>
								<th />
								<th>Basse</th>
								<th>Centrale</th>
								<th>Haute</th>
								<th>Ce que disent les études</th>
							</tr>
						</thead>
						<tbody>
							{politiques.familles.map((f) => {
								const texte = FAMILLES_POLITIQUES[f.id];
								return (
									<tr key={f.id}>
										<th>
											{texte?.nom}
											<small>enfants par femme, {texte?.unite}</small>
										</th>
										<td className="num">{enfants(f.effet.bas)}</td>
										<td className="num">{enfants(f.effet.central)}</td>
										<td className="num">{enfants(f.effet.haut)}</td>
										<td>{texte?.nature}</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
				<p className="reserve">
					Le coût de ces politiques est affiché à côté de leur effet, sans être
					déduit du solde des retraites : 13 000 euros par an et par place
					d'accueil, 2 milliards pour un congé parental mieux indemnisé (Cour
					des comptes, 2024), 30 milliards par point de PIB d'aides. Leur effet
					sur l'emploi des mères n'est pas compté. Pour l'égalité entre femmes
					et hommes et pour l'immigration, aucune étude lue ne donne d'effet
					chiffrable sur la natalité ou le solde migratoire : il n'y a donc pas
					de réglage. Le détail des études, avec leurs citations, est dans{" "}
					<a href="https://github.com/waltoss/nos-retraites/blob/main/data/references/elasticites.json">
						le fichier des sources
					</a>
					.
				</p>
			</section>

			<section className="bloc">
				<h2>Les paramètres ajustés</h2>
				<p className="sub">
					Valeurs non publiées : un programme les ajuste pour que les salaires
					et les durées de carrière simulés approchent les chiffres publiés.
					D'autres valeurs pourraient donner un accord aussi bon.
				</p>
				<table className="table">
					<tbody>
						{HYPOTHESES.map((h) => (
							<tr key={h.nom}>
								<th>{h.nom}</th>
								<td className="num">{h.valeur}</td>
							</tr>
						))}
					</tbody>
				</table>
				<h3>Carrières des fonctionnaires</h3>
				<p className="sub">
					Valeurs réglées à la main pour que les durées, les traitements, les
					âges et les pensions simulés approchent ceux que publient les deux
					régimes.
				</p>
				<table className="table">
					<tbody>
						{HYPOTHESES_FP.map((h) => (
							<tr key={h.nom}>
								<th>{h.nom}</th>
								<td className="num">{h.valeur}</td>
							</tr>
						))}
					</tbody>
				</table>
			</section>

			<section className="bloc">
				<h2>Les limites du modèle</h2>
				<ul className="limites">
					{LIMITES.map((l) => (
						<li key={l}>{l}</li>
					))}
				</ul>
			</section>
		</main>
	);
}
