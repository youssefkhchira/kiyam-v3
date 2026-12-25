export type Lang = 'en' | 'fr' | 'ar';
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'en', label: 'English' }, { code: 'fr', label: 'Français' }, { code: 'ar', label: 'العربية' },
];

const en = {
  home: 'Home', explore: 'Explore', create: 'Create', reels: 'Reels', profile: 'Profile', chats: 'Messages', notifications: 'Notifications', settings: 'Settings',
  signIn: 'Sign in', createAccount: 'Create account', loginOrEmail: 'Username or email', username: 'Username', email: 'Email', password: 'Password', displayName: 'Display name',
  haveAccount: 'Already have an account?', noAccount: 'New to Kiyam?', tagline: 'Rise together.', passwordHint: 'At least 8 characters',
  whatsOnMind: "What's on your mind?", post: 'Post', posting: 'Posting…', addMedia: 'Add photo or video', changeMedia: 'Change', removeMedia: 'Remove', uploading: 'Uploading…',
  comments: 'Comments', viewComments: 'View all {n} comments', writeComment: 'Write a comment…', noComments: 'No comments yet. Start the conversation.',
  like: 'Like', love: 'Love', haha: 'Haha', wow: 'Wow', sad: 'Sad', comment: 'Comment', share: 'Share',
  follow: 'Follow', following: 'Following', followers: 'Followers', posts: 'Posts', message: 'Message', editProfile: 'Edit profile', bio: 'Bio', save: 'Save', saved: 'Saved',
  suggested: 'People to follow', searchPlaceholder: 'Search people and posts', people: 'People', noPosts: 'Nothing here yet.', feedEmpty: 'Your feed is empty. Follow a few people to fill it.',
  noReels: 'No videos yet. Post one from Create.', noChats: 'No conversations yet. Open a profile and tap Message.', noNotifications: 'You are all caught up.',
  typeMessage: 'Write a message…', encrypted: 'Messages are end-to-end encrypted.', cannotDecrypt: 'Message unavailable on this device', noKey: 'This person has not set up encryption yet.',
  reacted: 'reacted to your post', commented: 'commented on your post', startedFollowing: 'started following you',
  language: 'Language', appearance: 'Appearance', system: 'System', light: 'Light', dark: 'Dark', restartNote: 'The layout direction changes after the app reloads.',
  logout: 'Sign out', deleteAccount: 'Delete account', deleteWarning: 'This permanently deletes your profile, posts, comments, messages and followers. It cannot be undone.',
  confirmPassword: 'Enter your password to confirm', delete: 'Delete', cancel: 'Cancel', deletePost: 'Delete post', deleteConfirm: 'Delete this post? This cannot be undone.',
  retry: 'Try again', loadError: 'Could not load. Check your connection.', justNow: 'now', now: 'now', required: 'Fill in all fields.', dangerZone: 'Account',
};
type Dict = typeof en;

const fr: Dict = {
  home: 'Accueil', explore: 'Explorer', create: 'Créer', reels: 'Reels', profile: 'Profil', chats: 'Messages', notifications: 'Notifications', settings: 'Réglages',
  signIn: 'Se connecter', createAccount: 'Créer un compte', loginOrEmail: "Nom d'utilisateur ou e-mail", username: "Nom d'utilisateur", email: 'E-mail', password: 'Mot de passe', displayName: 'Nom affiché',
  haveAccount: 'Vous avez déjà un compte ?', noAccount: 'Nouveau sur Kiyam ?', tagline: 'Montons ensemble.', passwordHint: 'Au moins 8 caractères',
  whatsOnMind: "À quoi pensez-vous ?", post: 'Publier', posting: 'Publication…', addMedia: 'Ajouter photo ou vidéo', changeMedia: 'Changer', removeMedia: 'Retirer', uploading: 'Envoi…',
  comments: 'Commentaires', viewComments: 'Voir les {n} commentaires', writeComment: 'Écrire un commentaire…', noComments: 'Aucun commentaire. Lancez la discussion.',
  like: "J'aime", love: 'Adore', haha: 'Haha', wow: 'Wow', sad: 'Triste', comment: 'Commenter', share: 'Partager',
  follow: 'Suivre', following: 'Abonné', followers: 'Abonnés', posts: 'Publications', message: 'Message', editProfile: 'Modifier le profil', bio: 'Bio', save: 'Enregistrer', saved: 'Enregistré',
  suggested: 'Personnes à suivre', searchPlaceholder: 'Rechercher des personnes et des posts', people: 'Personnes', noPosts: 'Rien ici pour le moment.', feedEmpty: "Votre fil est vide. Suivez quelques personnes pour le remplir.",
  noReels: 'Aucune vidéo. Publiez-en une depuis Créer.', noChats: "Aucune conversation. Ouvrez un profil et touchez Message.", noNotifications: 'Vous êtes à jour.',
  typeMessage: 'Écrire un message…', encrypted: 'Les messages sont chiffrés de bout en bout.', cannotDecrypt: 'Message indisponible sur cet appareil', noKey: "Cette personne n'a pas encore activé le chiffrement.",
  reacted: 'a réagi à votre publication', commented: 'a commenté votre publication', startedFollowing: "s'est abonné à vous",
  language: 'Langue', appearance: 'Apparence', system: 'Système', light: 'Clair', dark: 'Sombre', restartNote: "Le sens d'affichage change après le rechargement de l'app.",
  logout: 'Se déconnecter', deleteAccount: 'Supprimer le compte', deleteWarning: 'Cela supprime définitivement votre profil, vos posts, commentaires, messages et abonnés. Action irréversible.',
  confirmPassword: 'Saisissez votre mot de passe pour confirmer', delete: 'Supprimer', cancel: 'Annuler', deletePost: 'Supprimer la publication', deleteConfirm: 'Supprimer cette publication ? Action irréversible.',
  retry: 'Réessayer', loadError: 'Chargement impossible. Vérifiez votre connexion.', justNow: "à l'instant", now: 'maint.', required: 'Remplissez tous les champs.', dangerZone: 'Compte',
};

const ar: Dict = {
  home: 'الرئيسية', explore: 'استكشاف', create: 'إنشاء', reels: 'ريلز', profile: 'الملف', chats: 'الرسائل', notifications: 'الإشعارات', settings: 'الإعدادات',
  signIn: 'تسجيل الدخول', createAccount: 'إنشاء حساب', loginOrEmail: 'اسم المستخدم أو البريد', username: 'اسم المستخدم', email: 'البريد الإلكتروني', password: 'كلمة المرور', displayName: 'الاسم الظاهر',
  haveAccount: 'لديك حساب؟', noAccount: 'جديد في قيام؟', tagline: 'لنرتقِ معاً.', passwordHint: '8 أحرف على الأقل',
  whatsOnMind: 'بماذا تفكر؟', post: 'نشر', posting: 'جارٍ النشر…', addMedia: 'أضف صورة أو فيديو', changeMedia: 'تغيير', removeMedia: 'إزالة', uploading: 'جارٍ الرفع…',
  comments: 'التعليقات', viewComments: 'عرض كل التعليقات ({n})', writeComment: 'اكتب تعليقاً…', noComments: 'لا توجد تعليقات. ابدأ النقاش.',
  like: 'إعجاب', love: 'أحببته', haha: 'هاها', wow: 'واو', sad: 'حزين', comment: 'تعليق', share: 'مشاركة',
  follow: 'متابعة', following: 'تتابعه', followers: 'متابِعون', posts: 'منشورات', message: 'رسالة', editProfile: 'تعديل الملف', bio: 'نبذة', save: 'حفظ', saved: 'تم الحفظ',
  suggested: 'أشخاص قد تتابعهم', searchPlaceholder: 'ابحث عن أشخاص ومنشورات', people: 'الأشخاص', noPosts: 'لا شيء هنا بعد.', feedEmpty: 'صفحتك فارغة. تابع بعض الأشخاص لتمتلئ.',
  noReels: 'لا توجد فيديوهات. انشر واحداً من إنشاء.', noChats: 'لا توجد محادثات. افتح ملفاً واضغط رسالة.', noNotifications: 'لا جديد لديك.',
  typeMessage: 'اكتب رسالة…', encrypted: 'الرسائل مشفّرة من طرف إلى طرف.', cannotDecrypt: 'الرسالة غير متاحة على هذا الجهاز', noKey: 'لم يفعّل هذا الشخص التشفير بعد.',
  reacted: 'تفاعل مع منشورك', commented: 'علّق على منشورك', startedFollowing: 'بدأ بمتابعتك',
  language: 'اللغة', appearance: 'المظهر', system: 'النظام', light: 'فاتح', dark: 'داكن', restartNote: 'يتغير اتجاه الواجهة بعد إعادة تحميل التطبيق.',
  logout: 'تسجيل الخروج', deleteAccount: 'حذف الحساب', deleteWarning: 'سيتم حذف ملفك ومنشوراتك وتعليقاتك ورسائلك ومتابعيك نهائياً ولا يمكن التراجع.',
  confirmPassword: 'أدخل كلمة المرور للتأكيد', delete: 'حذف', cancel: 'إلغاء', deletePost: 'حذف المنشور', deleteConfirm: 'حذف هذا المنشور؟ لا يمكن التراجع.',
  retry: 'حاول مجدداً', loadError: 'تعذّر التحميل. تحقق من اتصالك.', justNow: 'الآن', now: 'الآن', required: 'املأ جميع الحقول.', dangerZone: 'الحساب',
};

export const dictionaries: Record<Lang, Dict> = { en, fr, ar };
export type TKey = keyof Dict;
