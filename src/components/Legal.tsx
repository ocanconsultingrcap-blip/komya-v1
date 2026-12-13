export default function Legal() {
  return (
    <>
      <button className="secondary" onClick={() => history.back()}>← Retour</button>
      <h2>Politique de confidentialité</h2>
      <div className="card">
        <p><small>Dernière mise à jour : décembre 2026</small></p>
        <p><b>1. Qui est responsable ?</b><br />KOMYA est une plateforme communautaire pour entrepreneurs africains, opérée par OCAN Consulting, fondateur et opérateur initial. Contact : ocanconsultingrcap@gmail.com</p>
        <p><b>2. Données collectées</b><br />À l'inscription : ton nom, ton adresse e-mail, et les informations de profil que tu choisis de compléter (pays, ville, secteur, entreprise, présentation, photo). Les contenus que tu publies (publications, commentaires, réactions, statuts, messages, avis) sont également stockés.</p>
        <p><b>3. Utilisation des données</b><br />Tes données servent uniquement au fonctionnement de la communauté : afficher ton profil, tes contributions, t'envoyer des notifications internes, et modérer les contenus. Nous ne vendons pas tes données et nous ne les revendons à aucun tiers.</p>
        <p><b>4. Visibilité de tes contenus</b><br />Tes publications sur l'accueil et dans les réseaux publics sont visibles par tous les membres connectés. Les contenus des réseaux privés ne sont visibles que par leurs membres. Tes messages privés ne sont visibles que par leurs destinataires.</p>
        <p><b>5. Hébergement</b><br />Les données sont hébergées par Supabase (base de données et authentification) et Netlify (application). Elles peuvent être stockées en dehors de ton pays.</p>
        <p><b>6. Tes droits</b><br />Tu peux consulter et modifier tes informations à tout moment depuis ton profil, exporter tes contenus, ou supprimer définitivement ton compte (bouton « Supprimer mon compte » dans ton profil). La suppression entraîne la perte de tes contenus et est irréversible.</p>
        <p><b>7. Cookies et stockage local</b><br />L'application utilise le stockage local de ton navigateur pour ta session et son fonctionnement hors ligne. Aucun cookie publicitaire.</p>
        <p><b>8. Mineurs</b><br />KOMYA s'adresse aux entrepreneurs et professionnels. L'usage par des mineurs n'est pas prévu.</p>
      </div>
      <h2>Conditions générales d'utilisation</h2>
      <div className="card">
        <p><b>1. Objet</b><br />KOMYA permet aux entrepreneurs d'apprendre, d'échanger, de relever des défis et de progresser ensemble. L'accès est gratuit dans la version actuelle.</p>
        <p><b>2. Ton engagement de membre</b><br />En utilisant KOMYA, tu t'engages à : publier des contenus véridiques et respectueux ; ne pas harceler, insulter ou discriminer ; ne pas publier de contenus illégaux, trompeurs, haineux ou obscènes ; ne pas usurper l'identité d'autrui ; ne pas faire de spam ni de publicité massive ; respecter la confidentialité des réseaux privés.</p>
        <p><b>3. Ressources et prestataires</b><br />Les ressources et services publiés par les membres sont sous leur responsabilité. KOMYA ne garantit ni leur qualité ni leur conformité. Les avis ne sont publiés que par des membres ayant réellement accédé à une ressource.</p>
        <p><b>4. Modération</b><br />L'équipe KOMYA peut modérer, suspendre ou supprimer tout contenu contrevenant aux présentes règles, et suspendre un compte en cas de violation répétée. Tu peux signaler tout contenu via le bouton de signalement.</p>
        <p><b>5. Limitation de responsabilité</b><br />KOMYA fournit un espace d'échange. Les conseils et expériences partagés par les membres n'engagent ni KOMYA ni OCAN Consulting. Chaque entrepreneur reste seul responsable de ses décisions d'affaires.</p>
        <p><b>6. Évolution des conditions</b><br />Ces conditions peuvent évoluer. Les modifications importantes seront annoncées dans l'application. Poursuivre l'usage vaut acceptation.</p>
        <p><b>7. Droit applicable</b><br />Les présentes conditions sont régies par le droit applicable au siège de l'opérateur. Tout litige sera traité en priorité par voie amiable.</p>
      </div>
    </>
  );
}
