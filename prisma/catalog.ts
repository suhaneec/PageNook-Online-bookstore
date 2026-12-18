// Seed catalogue for PageNook. Prices are integer rupees.
// releaseDate in the future => pre-order. Demo "editions" marked as such are PageNook exclusives (fictional editions).

export type SeedAuthor = {
  slug: string;
  name: string;
  bio: string;
  born: string;
  origin: string;
};

export type SeedBook = {
  slug: string;
  title: string;
  author: string; // author slug
  genre: string; // genre slug
  language: string;
  year: number;
  pages: number;
  blurb: string;
  pb: [number, number] | null; // [price, stock]
  hc: [number, number] | null;
  releaseDate?: string; // ISO date, future => pre-order
  featured?: boolean;
  cover?: string; // set by fetch-covers when a real cover exists
  ol?: string; // Open Library search query override
};

export const genres = [
  { slug: "literary-fiction", name: "Literary Fiction", tagline: "Interior lives, rendered with care." },
  { slug: "classics", name: "Classics", tagline: "The books that built the canon." },
  { slug: "historical-fiction", name: "Historical Fiction", tagline: "Empires, rivers, and the people in between." },
  { slug: "short-stories", name: "Short Stories", tagline: "Whole worlds in a single sitting." },
  { slug: "mythology", name: "Mythology", tagline: "Old stories, retold for now." },
  { slug: "poetry", name: "Poetry", tagline: "Language at its most concentrated." },
  { slug: "childrens", name: "Children's", tagline: "For readers of every height." },
];

export const authors: SeedAuthor[] = [
  { slug: "r-k-narayan", name: "R. K. Narayan", born: "1906", origin: "Madras (Chennai)",
    bio: "Creator of the fictional town of Malgudi, Narayan wrote with gentle irony about ordinary South Indian lives and became one of the first Indian novelists in English to find a global readership." },
  { slug: "rabindranath-tagore", name: "Rabindranath Tagore", born: "1861", origin: "Calcutta (Kolkata)",
    bio: "Poet, novelist, composer and painter, Tagore reshaped Bengali literature and in 1913 became the first non-European to win the Nobel Prize in Literature." },
  { slug: "premchand", name: "Munshi Premchand", born: "1880", origin: "Lamhi, Varanasi",
    bio: "The great realist of Hindi and Urdu fiction, Premchand wrote of peasants, debt, caste and dignity in some 300 stories and a dozen novels." },
  { slug: "arundhati-roy", name: "Arundhati Roy", born: "1961", origin: "Shillong",
    bio: "Booker Prize winner for her debut novel, Roy is equally known for her essays on politics, ecology and justice." },
  { slug: "amitav-ghosh", name: "Amitav Ghosh", born: "1956", origin: "Calcutta (Kolkata)",
    bio: "A novelist of oceans, migrations and empire, Ghosh blends archival research with sweeping storytelling. Jnanpith awardee, 2018." },
  { slug: "jhumpa-lahiri", name: "Jhumpa Lahiri", born: "1967", origin: "London",
    bio: "Pulitzer Prize-winning author whose quiet, exacting fiction follows Bengali families between India and America." },
  { slug: "kalki-krishnamurthy", name: "Kalki Krishnamurthy", born: "1899", origin: "Puthamangalam, Tamil Nadu",
    bio: "Journalist, freedom fighter and the most beloved historical novelist in Tamil, whose serialised epics are still read aloud across generations." },
  { slug: "ruskin-bond", name: "Ruskin Bond", born: "1934", origin: "Kasauli",
    bio: "The chronicler of the Himalayan foothills, Bond has written hundreds of stories, essays and novellas for children and adults alike." },
  { slug: "devdutt-pattanaik", name: "Devdutt Pattanaik", born: "1970", origin: "Mumbai",
    bio: "Mythologist and illustrator whose retellings make Indian epics and their ideas accessible to modern readers." },
  { slug: "vaikom-muhammad-basheer", name: "Vaikom Muhammad Basheer", born: "1908", origin: "Thalayolaparambu, Kerala",
    bio: "The 'Beypore Sultan' of Malayalam letters, Basheer wrote in an earthy, comic, deeply humane voice that broke every rule of literary Malayalam." },
];

export const books: SeedBook[] = [
  // R. K. Narayan
  { slug: "malgudi-days", title: "Malgudi Days", author: "r-k-narayan", genre: "short-stories", language: "English", year: 1943, pages: 256, featured: true,
    blurb: "Thirty-two stories of astrologers, pavement sellers and schoolboys in the fictional town of Malgudi — funny, tender and timeless.",
    pb: [299, 42], hc: [649, 12] },
  { slug: "swami-and-friends", title: "Swami and Friends", author: "r-k-narayan", genre: "classics", language: "English", year: 1935, pages: 192,
    blurb: "A ten-year-old's adventures with cricket, school and friendship in colonial South India — Narayan's luminous first novel.",
    pb: [249, 30], hc: [549, 8] },
  { slug: "the-guide", title: "The Guide", author: "r-k-narayan", genre: "literary-fiction", language: "English", year: 1958, pages: 240,
    blurb: "Raju, a railway tourist guide turned ex-convict, is mistaken for a holy man — and must decide whether to live up to the role.",
    pb: [299, 25], hc: [599, 6] },
  { slug: "the-english-teacher", title: "The English Teacher", author: "r-k-narayan", genre: "literary-fiction", language: "English", year: 1945, pages: 184,
    blurb: "A young lecturer's happy domestic life is upended by grief in Narayan's most personal, quietly devastating novel.",
    pb: [279, 18], hc: [579, 0] },
  { slug: "malgudi-days-anniversary", title: "Malgudi Days: Illustrated Anniversary Edition", author: "r-k-narayan", genre: "short-stories", language: "English", year: 2027, pages: 320,
    blurb: "A PageNook exclusive: the complete stories in cloth binding with deckle edges and newly commissioned line drawings.",
    pb: null, hc: [1499, 60], releaseDate: "2027-03-15", featured: true },

  // Tagore
  { slug: "gitanjali", title: "Gitanjali", author: "rabindranath-tagore", genre: "poetry", language: "English", year: 1912, pages: 112, featured: true,
    blurb: "The song offerings that won the Nobel Prize — devotional, intimate prose-poems translated by Tagore himself.",
    pb: [199, 50], hc: [499, 20] },
  { slug: "the-home-and-the-world", title: "The Home and the World", author: "rabindranath-tagore", genre: "classics", language: "English", year: 1916, pages: 256,
    blurb: "A marriage strains under the pull of nationalist fervour in this triangle of love, politics and conscience in Swadeshi-era Bengal.",
    pb: [299, 22], hc: [649, 7] },
  { slug: "gora-bengali", title: "Gora (গোরা)", author: "rabindranath-tagore", genre: "classics", language: "Bengali", year: 1910, pages: 480, ol: "Gora Tagore",
    blurb: "Tagore's longest novel: a fiercely orthodox young Hindu discovers the truth of his birth, and with it a larger idea of India.",
    pb: [349, 15], hc: [749, 5] },
  { slug: "golpoguchchho-bengali", title: "Galpaguchchha (গল্পগুচ্ছ)", author: "rabindranath-tagore", genre: "short-stories", language: "Bengali", year: 1926, pages: 620, ol: "Galpaguccha",
    blurb: "The collected short stories, including 'Kabuliwala' and 'Postmaster' — the foundation of the modern Bengali short story.",
    pb: [449, 12], hc: [899, 4] },

  // Premchand
  { slug: "godaan-hindi", title: "Godaan (गोदान)", author: "premchand", genre: "classics", language: "Hindi", year: 1936, pages: 320, featured: true, ol: "Godaan",
    blurb: "Hori, a poor farmer, dreams of owning a cow. Premchand's final, finest novel is an unflinching portrait of rural India.",
    pb: [225, 40], hc: [495, 10] },
  { slug: "nirmala-hindi", title: "Nirmala (निर्मला)", author: "premchand", genre: "literary-fiction", language: "Hindi", year: 1927, pages: 176, ol: "Nirmala Premchand",
    blurb: "A fifteen-year-old married to a widower twice her age — a searing novel about dowry and the lives it destroyed.",
    pb: [175, 35], hc: [399, 9] },
  { slug: "gaban-hindi", title: "Gaban (ग़बन)", author: "premchand", genre: "literary-fiction", language: "Hindi", year: 1931, pages: 288, ol: "Gaban Premchand",
    blurb: "A young clerk embezzles to satisfy his wife's longing for a necklace, and spirals into deceit and flight.",
    pb: [199, 28], hc: [449, 6] },
  { slug: "mansarovar-hindi", title: "Mansarovar: Selected Stories (मानसरोवर)", author: "premchand", genre: "short-stories", language: "Hindi", year: 1936, pages: 350, ol: "Mansarovar Premchand",
    blurb: "Includes 'Idgah', 'Kafan' and 'Bade Bhai Sahab' — stories that generations of Hindi readers learned by heart.",
    pb: [249, 31], hc: [549, 8] },
  { slug: "the-gift-of-a-cow", title: "The Gift of a Cow", author: "premchand", genre: "classics", language: "English", year: 1936, pages: 448, ol: "The Gift of a Cow Premchand",
    blurb: "Gordon Roadarmel's acclaimed English translation of Godaan, bringing Hori and Dhaniya's struggle to new readers.",
    pb: [399, 14], hc: [799, 3] },

  // Arundhati Roy
  { slug: "the-god-of-small-things", title: "The God of Small Things", author: "arundhati-roy", genre: "literary-fiction", language: "English", year: 1997, pages: 340, featured: true,
    blurb: "Twins Estha and Rahel reckon with a childhood tragedy in Ayemenem, Kerala. Winner of the 1997 Booker Prize.",
    pb: [399, 38], hc: [799, 11] },
  { slug: "the-ministry-of-utmost-happiness", title: "The Ministry of Utmost Happiness", author: "arundhati-roy", genre: "literary-fiction", language: "English", year: 2017, pages: 464,
    blurb: "From a Delhi graveyard to the valleys of Kashmir, a chorus of outcasts builds a home against a hostile century.",
    pb: [499, 20], hc: [899, 2] },

  // Amitav Ghosh
  { slug: "the-hungry-tide", title: "The Hungry Tide", author: "amitav-ghosh", genre: "literary-fiction", language: "English", year: 2004, pages: 400, featured: true,
    blurb: "A marine biologist and a translator journey into the Sundarbans, where tigers, tides and history collide.",
    pb: [399, 27], hc: [799, 7] },
  { slug: "sea-of-poppies", title: "Sea of Poppies", author: "amitav-ghosh", genre: "historical-fiction", language: "English", year: 2008, pages: 528, featured: true,
    blurb: "1838: on the eve of the Opium Wars, a motley crew gathers aboard the Ibis. The first book of the Ibis trilogy.",
    pb: [499, 24], hc: [999, 9] },
  { slug: "the-shadow-lines", title: "The Shadow Lines", author: "amitav-ghosh", genre: "literary-fiction", language: "English", year: 1988, pages: 288,
    blurb: "Memory, borders and the violence of Partition, told through a family spread between Calcutta, Dhaka and London.",
    pb: [349, 19], hc: [699, 5] },
  { slug: "the-glass-palace", title: "The Glass Palace", author: "amitav-ghosh", genre: "historical-fiction", language: "English", year: 2000, pages: 560,
    blurb: "A century of Burma, India and Malaya, from the fall of the Konbaung dynasty through the Second World War.",
    pb: [499, 16], hc: [949, 4] },

  // Jhumpa Lahiri
  { slug: "interpreter-of-maladies", title: "Interpreter of Maladies", author: "jhumpa-lahiri", genre: "short-stories", language: "English", year: 1999, pages: 208,
    blurb: "Nine stories of displacement and longing that won the Pulitzer Prize for Fiction.",
    pb: [399, 33], hc: [749, 10] },
  { slug: "the-namesake", title: "The Namesake", author: "jhumpa-lahiri", genre: "literary-fiction", language: "English", year: 2003, pages: 304,
    blurb: "Gogol Ganguli, named after a Russian writer, grows up between Calcutta traditions and Massachusetts suburbs.",
    pb: [399, 29], hc: [749, 8] },
  { slug: "the-lowland", title: "The Lowland", author: "jhumpa-lahiri", genre: "literary-fiction", language: "English", year: 2013, pages: 352,
    blurb: "Two brothers in 1960s Calcutta take opposite paths — one to revolution, one to Rhode Island — with consequences for generations.",
    pb: [449, 17], hc: [849, 5] },

  // Kalki
  { slug: "ponniyin-selvan-tamil", title: "Ponniyin Selvan (பொன்னியின் செல்வன்)", author: "kalki-krishnamurthy", genre: "historical-fiction", language: "Tamil", year: 1955, pages: 2400, featured: true, ol: "Ponniyin Selvan",
    blurb: "The epic of the Chola court — conspiracies, spies and the young prince Arulmozhi Varman, in Kalki's original Tamil.",
    pb: [999, 20], hc: [1899, 6] },
  { slug: "sivagamiyin-sabatham-tamil", title: "Sivagamiyin Sabatham (சிவகாமியின் சபதம்)", author: "kalki-krishnamurthy", genre: "historical-fiction", language: "Tamil", year: 1948, pages: 1100, ol: "Sivagamiyin Sabatham",
    blurb: "A dancer's vow against the Chalukya king, set in the Pallava capital of Kanchi during the age of Mahendra Varman.",
    pb: [699, 14], hc: [1299, 4] },
  { slug: "parthiban-kanavu-tamil", title: "Parthiban Kanavu (பார்த்திபன் கனவு)", author: "kalki-krishnamurthy", genre: "historical-fiction", language: "Tamil", year: 1942, pages: 420, ol: "Parthiban Kanavu",
    blurb: "A Chola king's dream of independence, carried by his son into the court of the mighty Pallavas.",
    pb: [349, 18], hc: [699, 5] },
  { slug: "ponniyin-selvan-collectors", title: "Ponniyin Selvan: Collector's Box Set (Tamil)", author: "kalki-krishnamurthy", genre: "historical-fiction", language: "Tamil", year: 2027, pages: 2400,
    blurb: "A PageNook exclusive five-volume linen box set with gilt edges, maps of the Chola realm and a ribbon marker in every volume.",
    pb: null, hc: [4999, 40], releaseDate: "2027-02-01" },

  // Ruskin Bond
  { slug: "the-blue-umbrella", title: "The Blue Umbrella", author: "ruskin-bond", genre: "childrens", language: "English", year: 1974, pages: 96,
    blurb: "Binya trades her leopard-claw pendant for a beautiful blue umbrella — and the whole Garhwal village wants it.",
    pb: [175, 55], hc: [399, 15] },
  { slug: "the-room-on-the-roof", title: "The Room on the Roof", author: "ruskin-bond", genre: "childrens", language: "English", year: 1956, pages: 176,
    blurb: "Sixteen-year-old Rusty runs away from his guardian's house into the bazaars and friendships of Dehra.",
    pb: [250, 34], hc: [499, 9] },
  { slug: "rusty-the-boy-from-the-hills", title: "Rusty, the Boy from the Hills", author: "ruskin-bond", genre: "childrens", language: "English", year: 2002, pages: 128,
    blurb: "Stories of Rusty's childhood in the hills — grandparents, pet pythons and the first taste of adventure.",
    pb: [199, 40], hc: null },

  // Devdutt Pattanaik
  { slug: "jaya", title: "Jaya: An Illustrated Retelling of the Mahabharata", author: "devdutt-pattanaik", genre: "mythology", language: "English", year: 2010, pages: 368, featured: true,
    blurb: "The Mahabharata in 108 short chapters with the author's own line drawings, and notes on its many regional variants.",
    pb: [499, 36], hc: [999, 12] },
  { slug: "sita", title: "Sita: An Illustrated Retelling of the Ramayana", author: "devdutt-pattanaik", genre: "mythology", language: "English", year: 2013, pages: 344,
    blurb: "The Ramayana retold through Sita's eyes, drawing on folk, temple and regional versions of the epic.",
    pb: [499, 26], hc: [999, 8] },
  { slug: "my-gita", title: "My Gita", author: "devdutt-pattanaik", genre: "mythology", language: "English", year: 2015, pages: 240,
    blurb: "A thematic, illustrated reading of the Bhagavad Gita for people who want its ideas, not its sermons.",
    pb: [399, 21], hc: null },
  { slug: "jaya-collectors", title: "Jaya: Hardbound Collector's Edition", author: "devdutt-pattanaik", genre: "mythology", language: "English", year: 2027, pages: 400,
    blurb: "A PageNook exclusive: oversized cloth hardcover with gold-foiled illustrations and a new afterword on the epic's women.",
    pb: null, hc: [1799, 50], releaseDate: "2027-01-20" },

  // Basheer
  { slug: "balyakalasakhi-malayalam", title: "Balyakalasakhi (ബാല്യകാലസഖി)", author: "vaikom-muhammad-basheer", genre: "classics", language: "Malayalam", year: 1944, pages: 96, ol: "Balyakalasakhi",
    blurb: "Majeed and Suhara, childhood sweethearts, grow up into a world of poverty and parting. A landmark Malayalam love story.",
    pb: [150, 30], hc: [350, 6] },
  { slug: "pathummayude-aadu-malayalam", title: "Pathummayude Aadu (പാത്തുമ്മായുടെ ആട്)", author: "vaikom-muhammad-basheer", genre: "classics", language: "Malayalam", year: 1959, pages: 112, ol: "Pathummayude Aadu",
    blurb: "A goat eats everything in a crowded household — and becomes the centre of Basheer's funniest, most loving book.",
    pb: [160, 24], hc: [360, 5] },
  { slug: "basheer-centenary-reader", title: "The Basheer Reader: Centenary Edition (Malayalam)", author: "vaikom-muhammad-basheer", genre: "short-stories", language: "Malayalam", year: 2027, pages: 520,
    blurb: "A PageNook exclusive gathering of Basheer's stories and memoirs, set in a new Malayalam typeface on cream laid paper.",
    pb: [699, 45], hc: [1299, 30], releaseDate: "2027-06-21" },
];

// Demo reviews: [bookSlug, reviewerEmail, rating, body]
export const REVIEWS: [string, string, number, string][] = [
  ["the-god-of-small-things", "ananya@pagenook.in", 5, "The prose is lyrical and strange in the best way. The twins felt so vivid, and the ending broke my heart."],
  ["the-god-of-small-things", "kabir@pagenook.in", 4, "Beautiful writing, though the non-linear structure was hard to follow for the first fifty pages."],
  ["the-god-of-small-things", "meera@pagenook.in", 5, "Kerala comes alive — the river, the house, the history. A moving, unforgettable novel."],
  ["the-god-of-small-things", "rohan@pagenook.in", 3, "Gorgeous sentences but slow in places. I admired it more than I enjoyed it."],
  ["malgudi-days", "ananya@pagenook.in", 5, "Funny, gentle and wise. Every story is a small window into a town I now feel I know."],
  ["malgudi-days", "rohan@pagenook.in", 5, "Simple language, huge heart. Perfect bedtime reading; the astrologer story is a classic."],
  ["malgudi-days", "kabir@pagenook.in", 4, "Charming characters and lovely humour. The hardcover binding is excellent."],
  ["godaan-hindi", "meera@pagenook.in", 5, "प्रेमचंद का सबसे सशक्त उपन्यास. Hori's story is heartbreaking and the village setting is so real."],
  ["godaan-hindi", "kabir@pagenook.in", 4, "A demanding but rewarding read. Dense in places, but the characters stay with you."],
  ["godaan-hindi", "rohan@pagenook.in", 5, "Read it in school, re-read it now — it is even more moving as an adult. Good quality paper too."],
  ["sea-of-poppies", "ananya@pagenook.in", 5, "Gripping historical adventure. The research is astonishing and the ship's crew are vivid characters."],
  ["sea-of-poppies", "meera@pagenook.in", 3, "The pidgin dialogue made it slow going at first, but the story picks up."],
  ["sea-of-poppies", "rohan@pagenook.in", 4, "Couldn't put it down after the first third. Immersive history of the opium trade."],
  ["the-namesake", "kabir@pagenook.in", 4, "Quiet and precise. Gogol's struggle with his name is touching."],
  ["the-namesake", "ananya@pagenook.in", 5, "Elegant writing about family and belonging; felt very personal."],
  ["gitanjali", "meera@pagenook.in", 5, "Poetic and calming. I keep it on my bedside table."],
  ["jaya", "rohan@pagenook.in", 5, "Accessible retelling with lovely illustrations — the notes on regional variants are fascinating."],
];
