const pageIntentConfig = {
  '/': {
    en: {
      audience: 'Congolese and African diaspora families, students, and professionals seeking a trusted national Christian community in the U.S.',
      understanding: 'NAACUS is a national ministry network that supports faith, unity, discipleship, and practical community support.',
      nextStepLabel: 'Explore Events',
      nextStepPath: '/events',
    },
    fr: {
      audience: 'Familles, étudiants et professionnels de la diaspora congolaise et africaine recherchant une communauté chrétienne nationale de confiance aux États-Unis.',
      understanding: 'NAACUS est un réseau ministériel national qui soutient la foi, l\'unité, la formation spirituelle et l\'entraide communautaire.',
      nextStepLabel: 'Voir les événements',
      nextStepPath: '/events',
    },
  },
  '/about': {
    en: {
      audience: 'Visitors who need to understand NAACUS identity, mission, and legitimacy.',
      understanding: 'NAACUS exists to connect believers and churches through fellowship, leadership, and service rooted in Christian values.',
      nextStepLabel: 'Meet the Leadership Team',
      nextStepPath: '/leadership',
    },
    fr: {
      audience: 'Visiteurs qui veulent comprendre l\'identité, la mission et la crédibilité de NAACUS.',
      understanding: 'NAACUS existe pour connecter les croyants et les églises par la communion, le leadership et le service selon les valeurs chrétiennes.',
      nextStepLabel: 'Voir l\'équipe dirigeante',
      nextStepPath: '/leadership',
    },
  },
  '/leadership': {
    en: {
      audience: 'Members and partners looking for accountable national leadership and points of contact.',
      understanding: 'The leadership team provides national direction, stewardship, and transparent coordination of NAACUS ministries.',
      nextStepLabel: 'Contact the Team',
      nextStepPath: '/contact',
    },
    fr: {
      audience: 'Membres et partenaires recherchant un leadership national responsable et des points de contact.',
      understanding: 'L\'équipe dirigeante assure l\'orientation nationale, la bonne gestion et la coordination transparente des ministères NAACUS.',
      nextStepLabel: 'Contacter l\'équipe',
      nextStepPath: '/contact',
    },
  },
  '/events': {
    en: {
      audience: 'People ready to engage in NAACUS gatherings, conferences, and national fellowship moments.',
      understanding: 'Events are key opportunities to worship, learn, network, and grow in Christian unity across communities.',
      nextStepLabel: 'Register or Prepare to Attend',
      nextStepPath: '/2025',
    },
    fr: {
      audience: 'Personnes prêtes à participer aux rassemblements, conférences et moments de communion nationale de NAACUS.',
      understanding: 'Les événements sont des occasions majeures pour adorer, apprendre, créer des liens et grandir dans l\'unité chrétienne.',
      nextStepLabel: 'S\'inscrire ou se préparer',
      nextStepPath: '/2025',
    },
  },
  '/2025': {
    en: {
      audience: 'Attendees and families planning for the NAACUS annual conference.',
      understanding: 'This page provides conference essentials so participants can plan confidently and participate fully.',
      nextStepLabel: 'Contact for Conference Support',
      nextStepPath: '/contact',
    },
    fr: {
      audience: 'Participants et familles qui préparent la conférence annuelle NAACUS.',
      understanding: 'Cette page donne les informations essentielles pour permettre une preparation claire et une participation complete.',
      nextStepLabel: 'Demander une assistance conference',
      nextStepPath: '/contact',
    },
  },
  '/2027': {
    en: {
      audience: 'Members, clergy and families planning to attend the NAACUS 2027 National Conference at Neumann University, in the Philadelphia area.',
      understanding: 'This page gives the conference dates, location and ways to take part so people can plan early.',
      nextStepLabel: 'Ask About the Conference',
      nextStepPath: '/contact',
    },
    fr: {
      audience: 'Membres, clergé et familles qui prévoient de participer à la Conférence nationale NAACUS 2027 à Neumann University, dans la région de Philadelphie.',
      understanding: 'Cette page présente les dates, le lieu et les façons de participer pour préparer sa venue à l’avance.',
      nextStepLabel: 'Poser une question sur la conférence',
      nextStepPath: '/contact',
    },
  },
  '/2027/register': {
    en: {
      audience: 'People registering themselves, their family or their group for the NAACUS 2027 National Conference.',
      understanding: 'This page takes registration in five steps: tickets, attendees, sessions, contact, then secure payment with Stripe.',
      nextStepLabel: 'Ask About Registration',
      nextStepPath: '/contact',
    },
    fr: {
      audience: 'Personnes qui inscrivent elles-mêmes, leur famille ou leur groupe à la Conférence nationale NAACUS 2027.',
      understanding: 'Cette page prend l’inscription en cinq étapes : billets, participants, sessions, coordonnées, puis paiement sécurisé avec Stripe.',
      nextStepLabel: 'Poser une question sur l’inscription',
      nextStepPath: '/contact',
    },
  },
  '/2027/register/confirmation': {
    en: {
      audience: 'People who have just registered for the NAACUS 2027 National Conference.',
      understanding: 'This page confirms the registration, with its number, sessions and items to pick up at check-in.',
      nextStepLabel: 'Back to the Conference Page',
      nextStepPath: '/2027',
    },
    fr: {
      audience: 'Personnes qui viennent de s’inscrire à la Conférence nationale NAACUS 2027.',
      understanding: 'Cette page confirme l’inscription, avec son numéro, les sessions et les articles à retirer à l’accueil.',
      nextStepLabel: 'Retour à la page de la conférence',
      nextStepPath: '/2027',
    },
  },
  '/2027/checkin': {
    en: {
      audience: 'Volunteers the committee listed for the NAACUS 2027 check-in desk.',
      understanding: 'This page lets volunteers scan a check-in code or search, mark who has arrived and record the items handed out.',
      nextStepLabel: 'Back to the Conference Page',
      nextStepPath: '/2027',
    },
    fr: {
      audience: 'Bénévoles inscrits par le comité pour l’accueil des participants NAACUS 2027.',
      understanding: 'Cette page permet aux bénévoles de scanner un code d’accueil ou de chercher, d’indiquer qui est arrivé et de noter les articles remis.',
      nextStepLabel: 'Retour à la page de la conférence',
      nextStepPath: '/2027',
    },
  },
  '/2027/today': {
    en: {
      audience: 'People attending the NAACUS 2027 National Conference, who open it from a QR code in the hall.',
      understanding: 'This page shows the programme of each conference day, what is on now and next, with times, speakers and rooms.',
      nextStepLabel: 'Back to the Conference Page',
      nextStepPath: '/2027',
    },
    fr: {
      audience: 'Participants à la Conférence nationale NAACUS 2027, qui l’ouvrent avec un code QR dans la salle.',
      understanding: 'Cette page montre le programme de chaque jour de la conférence, ce qui se passe maintenant et ensuite, avec les heures, les intervenants et les salles.',
      nextStepLabel: 'Retour à la page de la conférence',
      nextStepPath: '/2027',
    },
  },
  '/2027/worship': {
    en: {
      audience: 'People at a Mass of the NAACUS 2027 National Conference, who open it from a QR code.',
      understanding: 'This page is the worship aid of each conference Mass: readings, psalm response, hymns and who reads, in English and French.',
      nextStepLabel: 'Back to the Conference Page',
      nextStepPath: '/2027',
    },
    fr: {
      audience: 'Participants à une messe de la Conférence nationale NAACUS 2027, qui l’ouvrent avec un code QR.',
      understanding: 'Cette page est le livret de chaque messe de la conférence : lectures, refrain du psaume, chants et lecteurs, en anglais et en français.',
      nextStepLabel: 'Retour à la page de la conférence',
      nextStepPath: '/2027',
    },
  },
  '/convention-2027': {
    en: {
      audience: 'Visitors following an older link to the NAACUS 2027 National Conference.',
      understanding: 'This address leads to the NAACUS 2027 National Conference page in Philadelphia.',
      nextStepLabel: 'See Upcoming Events',
      nextStepPath: '/events',
    },
    fr: {
      audience: 'Visiteurs qui suivent un ancien lien vers la Conférence nationale NAACUS 2027.',
      understanding: 'Cette adresse mène à la page de la Conférence nationale NAACUS 2027 à Philadelphie.',
      nextStepLabel: 'Voir les événements à venir',
      nextStepPath: '/events',
    },
  },
  '/design-system': {
    en: {
      audience: 'Volunteers and contributors who build and maintain the NAACUS website.',
      understanding: 'This page shows the shared colors, type and components so every page stays consistent.',
      nextStepLabel: 'Contact the Website Team',
      nextStepPath: '/contact',
    },
    fr: {
      audience: 'Bénévoles et contributeurs qui créent et entretiennent le site NAACUS.',
      understanding: 'Cette page présente les couleurs, la typographie et les composants communs pour garder un site cohérent.',
      nextStepLabel: 'Contacter l’équipe du site',
      nextStepPath: '/contact',
    },
  },
  '/fellowship-ministries': {
    en: {
      audience: 'Believers who want to find active ministry communities and service opportunities.',
      understanding: 'Fellowship ministries are practical pathways for discipleship, mutual care, and impact.',
      nextStepLabel: 'View Programs and Activities',
      nextStepPath: '/programs-activities',
    },
    fr: {
      audience: 'Croyants qui souhaitent trouver des communautés ministérielles actives et des opportunités de service.',
      understanding: 'Les ministères de communion sont des voies concrètes de formation, d\'entraide et d\'impact.',
      nextStepLabel: 'Voir les programmes et activités',
      nextStepPath: '/programs-activities',
    },
  },
  '/programs-activities': {
    en: {
      audience: 'People searching for concrete NAACUS programs, ministries, and pathways to participate.',
      understanding: 'Programs and activities translate NAACUS mission into real support, growth, and service.',
      nextStepLabel: 'Join as a Member',
      nextStepPath: '/membership',
    },
    fr: {
      audience: 'Personnes qui cherchent des programmes et activités concrètes de NAACUS pour participer.',
      understanding: 'Les programmes et activités traduisent la mission de NAACUS en soutien réel, croissance et service.',
      nextStepLabel: 'Adhérer comme membre',
      nextStepPath: '/membership',
    },
  },
  '/membership': {
    en: {
      audience: 'Individuals and families ready to formally belong and grow within the NAACUS national community.',
      understanding: 'Membership connects you to spiritual formation, national fellowship, and coordinated service.',
      nextStepLabel: 'Start Membership',
      nextStepPath: '/membership',
    },
    fr: {
      audience: 'Personnes et familles prêtes à s\'engager officiellement dans la communauté nationale NAACUS.',
      understanding: 'L\'adhésion vous connecte à la formation spirituelle, à la communion nationale et au service coordonné.',
      nextStepLabel: 'Commencer l\'adhésion',
      nextStepPath: '/membership',
    },
  },
  '/volunteer': {
    en: {
      audience: 'Members and supporters who want to serve through NAACUS initiatives.',
      understanding: 'Volunteering is a direct way to strengthen ministries, events, and member care.',
      nextStepLabel: 'Contact Volunteer Coordination',
      nextStepPath: '/contact',
    },
    fr: {
      audience: 'Membres et soutiens qui veulent servir à travers les initiatives NAACUS.',
      understanding: 'Le bénévolat est un moyen direct de renforcer les ministères, événements et l\'accompagnement des membres.',
      nextStepLabel: 'Contacter la coordination bénévole',
      nextStepPath: '/contact',
    },
  },
  '/resources': {
    en: {
      audience: 'Members and ministry leaders looking for reliable NAACUS materials and references.',
      understanding: 'Resources equip individuals and communities with trusted content for faith and service.',
      nextStepLabel: 'Browse Prayer Library',
      nextStepPath: '/prayer-library',
    },
    fr: {
      audience: 'Membres et responsables ministériels à la recherche de ressources NAACUS fiables.',
      understanding: 'Les ressources équipent les personnes et les communautés avec un contenu de confiance pour la foi et le service.',
      nextStepLabel: 'Parcourir la bibliothèque de prières',
      nextStepPath: '/prayer-library',
    },
  },
  '/prayer-library': {
    en: {
      audience: 'Believers seeking prayer support, spiritual encouragement, and shared faith practices.',
      understanding: 'The prayer library helps individuals and families pray with biblical guidance and communal support.',
      nextStepLabel: 'Send Feedback or Prayer Needs',
      nextStepPath: '/feedback',
    },
    fr: {
      audience: 'Croyants en recherche de soutien dans la prière, d\'encouragement spirituel et de pratiques de foi partagées.',
      understanding: 'La bibliothèque de prières aide les personnes et familles à prier avec un accompagnement biblique et communautaire.',
      nextStepLabel: 'Envoyer un retour ou un besoin de prière',
      nextStepPath: '/feedback',
    },
  },
  '/newsletters': {
    en: {
      audience: 'People who want ongoing national updates, testimonies, and ministry communication.',
      understanding: 'Newsletters keep the NAACUS community informed, aligned, and connected across regions.',
      nextStepLabel: 'Contact Communications',
      nextStepPath: '/contact',
    },
    fr: {
      audience: 'Personnes qui souhaitent des mises à jour nationales, témoignages et communications ministérielles régulières.',
      understanding: 'Les newsletters gardent la communauté NAACUS informée, alignée et connectée entre les régions.',
      nextStepLabel: 'Contacter la communication',
      nextStepPath: '/contact',
    },
  },
  '/newsletter/confirm': {
    en: {
      audience: 'People confirming their NAACUS newsletter subscription from the email link.',
      understanding: 'One click confirms the subscription; the summary shows what they will receive and how to change it.',
      nextStepLabel: 'See Upcoming Events',
      nextStepPath: '/events',
    },
    fr: {
      audience: 'Personnes qui confirment leur abonnement au bulletin NAACUS depuis le lien reçu par courriel.',
      understanding: 'Un clic confirme l’abonnement ; le résumé indique ce qu’elles recevront et comment le modifier.',
      nextStepLabel: 'Voir les événements',
      nextStepPath: '/events',
    },
  },
  '/newsletter/manage': {
    en: {
      audience: 'Subscribers changing how often they hear from NAACUS, or unsubscribing.',
      understanding: 'Every NAACUS email links here: frequency, topics, language and unsubscribe, with no account or password.',
      nextStepLabel: 'Read the Newsletters',
      nextStepPath: '/newsletters',
    },
    fr: {
      audience: 'Abonnés qui modifient la fréquence des messages NAACUS ou se désabonnent.',
      understanding: 'Chaque message NAACUS renvoie ici : fréquence, sujets, langue et désabonnement, sans compte ni mot de passe.',
      nextStepLabel: 'Lire les bulletins',
      nextStepPath: '/newsletters',
    },
  },
  '/contact': {
    en: {
      audience: 'Anyone seeking direct connection with NAACUS leadership, teams, or support channels.',
      understanding: 'This is the trusted contact point for questions, partnership, support, and next steps.',
      nextStepLabel: 'Send Your Message',
      nextStepPath: '/contact',
    },
    fr: {
      audience: 'Toute personne souhaitant un contact direct avec la direction, les équipes ou le support NAACUS.',
      understanding: 'C\'est le point de contact de confiance pour vos questions, partenariats, besoins et prochaines étapes.',
      nextStepLabel: 'Envoyer votre message',
      nextStepPath: '/contact',
    },
  },
  '/donation': {
    en: {
      audience: 'Supporters who want to invest in NAACUS mission, events, and community impact.',
      understanding: 'Donations fuel ministry execution, member support, and faith-centered national initiatives.',
      nextStepLabel: 'Give Securely',
      nextStepPath: '/donation',
    },
    fr: {
      audience: 'Soutiens qui veulent investir dans la mission, les événements et l\'impact communautaire de NAACUS.',
      understanding: 'Les dons soutiennent l\'exécution des ministères, l\'accompagnement des membres et les initiatives nationales fondées sur la foi.',
      nextStepLabel: 'Donner en sécurité',
      nextStepPath: '/donation',
    },
  },
  '/dues-registration': {
    en: {
      audience: 'Members who are ready to complete annual dues and formal registration support for NAACUS.',
      understanding: 'Dues registration helps sustain member services, ministry coordination, and accountable community operations.',
      nextStepLabel: 'View Membership Details',
      nextStepPath: '/membership',
    },
    fr: {
      audience: 'Membres prêts à finaliser les cotisations annuelles et le soutien à l\'inscription formelle de NAACUS.',
      understanding: 'L\'inscription aux cotisations soutient les services aux membres, la coordination des ministères et une gestion communautaire responsable.',
      nextStepLabel: 'Voir les détails d\'adhésion',
      nextStepPath: '/membership',
    },
  },
  '/donation/thank-you': {
    en: {
      audience: 'Donors returning from Stripe after a gift.',
      understanding: 'Confirms the gift was received and that Stripe emails the receipt; suggests what to do next.',
      nextStepLabel: 'Conference 2027',
      nextStepPath: '/2027',
    },
    fr: {
      audience: 'Donateurs qui reviennent de Stripe après un don.',
      understanding: 'Confirme que le don a bien été reçu et que Stripe envoie le reçu ; propose la suite.',
      nextStepLabel: 'Conférence 2027',
      nextStepPath: '/2027',
    },
  },
  '/membership/welcome': {
    en: {
      audience: 'New members and members who just renewed their dues.',
      understanding: 'Confirms the payment, the member number and the date dues are paid through.',
      nextStepLabel: 'Explore our ministries',
      nextStepPath: '/fellowship-ministries',
    },
    fr: {
      audience: 'Nouveaux membres et membres qui viennent de renouveler leur cotisation.',
      understanding: 'Confirme le paiement, le numéro de membre et la date jusqu’à laquelle la cotisation est payée.',
      nextStepLabel: 'Découvrir nos ministères',
      nextStepPath: '/fellowship-ministries',
    },
  },
  '/faq': {
    en: {
      audience: 'New visitors and members with practical questions about NAACUS services and participation.',
      understanding: 'The FAQ clarifies key topics quickly so people can decide and act with confidence.',
      nextStepLabel: 'Still Need Help? Contact Us',
      nextStepPath: '/contact',
    },
    fr: {
      audience: 'Nouveaux visiteurs et membres ayant des questions pratiques sur les services et la participation chez NAACUS.',
      understanding: 'La FAQ clarifie rapidement les sujets essentiels pour permettre des décisions et actions en confiance.',
      nextStepLabel: 'Besoin d\'aide? Contactez-nous',
      nextStepPath: '/contact',
    },
  },
  '/feedback': {
    en: {
      audience: 'Visitors and members who want to share feedback to improve NAACUS experience and impact.',
      understanding: 'Feedback helps NAACUS stay accountable, relevant, and responsive to community needs.',
      nextStepLabel: 'Share Your Feedback',
      nextStepPath: '/feedback',
    },
    fr: {
      audience: 'Visiteurs et membres qui veulent partager leurs retours pour améliorer l\'expérience et l\'impact de NAACUS.',
      understanding: 'Les retours aident NAACUS à rester responsable, pertinent et attentif aux besoins de la communauté.',
      nextStepLabel: 'Partager votre retour',
      nextStepPath: '/feedback',
    },
  },
  '/privacy': {
    en: {
      audience: 'Anyone who wants to understand how NAACUS handles personal information and consent.',
      understanding: 'This page explains privacy commitments, data use, and user rights in plain language.',
      nextStepLabel: 'Review FAQs',
      nextStepPath: '/faq',
    },
    fr: {
      audience: 'Toute personne qui souhaite comprendre comment NAACUS traite les données personnelles et le consentement.',
      understanding: 'Cette page explique les engagements de confidentialité, l\'usage des données et les droits des utilisateurs en langage clair.',
      nextStepLabel: 'Consulter la FAQ',
      nextStepPath: '/faq',
    },
  },
  '/not-found': {
    en: {
      audience: 'Visitors who could not find the page they expected.',
      understanding: 'The requested page may have moved or no longer exists.',
      nextStepLabel: 'Go to Home',
      nextStepPath: '/',
    },
    fr: {
      audience: 'Visiteurs qui n\'ont pas trouvé la page attendue.',
      understanding: 'La page demandée a peut-être été déplacée ou n\'existe plus.',
      nextStepLabel: 'Retourner à l\'accueil',
      nextStepPath: '/',
    },
  },
};

function normalizeLanguage(language) {
  return (language || 'en').split('-')[0] === 'fr' ? 'fr' : 'en';
}

function resolveRouteKey(pathname) {
  if (!pathname || pathname === '*') {
    return '/not-found';
  }

  if (pathname.startsWith('/ministries/')) {
    return '/fellowship-ministries';
  }

  // A Mass's pages in the worship aid (/2027/worship/:massId, /2027/worship/:massId/:section).
  if (pathname.startsWith('/2027/worship/')) {
    return '/2027/worship';
  }

  return pageIntentConfig[pathname] ? pathname : '/not-found';
}

export function getPageIntent(pathname, language) {
  const locale = normalizeLanguage(language);
  const routeKey = resolveRouteKey(pathname);
  return pageIntentConfig[routeKey][locale];
}
