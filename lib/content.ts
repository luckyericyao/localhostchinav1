import { routePhotography } from "@/lib/routePhotography";

export const arrangements = [
  {
    title: "Local Hosts",
    href: "/china/local-hosts",
    copy:
      "Not scripted guides. Thoughtful locals with taste, patience, cultural awareness, and real knowledge of their city."
  },
  {
    title: "Private Routes",
    href: "/china/private-routes",
    copy:
      "Routes shaped around your interests, pace, scope, and curiosity — not a fixed tourist template."
  },
  {
    title: "Seamless Logistics",
    href: "/china/seamless-logistics",
    copy:
      "Private cars, drivers, restaurants, translation support, local apps, payments, transport, and practical help."
  },
  {
    title: "Real Access",
    href: "/china/real-access",
    copy:
      "Restaurants, neighborhoods, conversations, daily rhythms, and places that rarely appear on standard travel lists."
  }
];

export const culturalVisualLayers = {
  home: {
    eyebrow: "Cultural Texture",
    title: "Practice, old roads, temples, and the tea table.",
    body:
      "Follow your curiosity into a temple courtyard, along an old road, or across a tea table. Local context gives these encounters meaning.",
    items: [
      {
        title: "Martial Discipline",
        copy:
          "Repetition, breath, and restraint offer a way into Chinese martial culture beyond a performance.",
        src: "/images/shaolin-practice-courtyard.png",
        alt: "Restrained Shaolin martial practice in a stone courtyard at dawn."
      },
      {
        title: "Ancient Roads",
        copy:
          "Old stone roads, temple gates, and walled thresholds make historical China feel physically present.",
        src: "/images/cultural-ancient-road.png",
        alt: "Ancient Chinese stone road leading toward an old temple gate in mountain haze."
      },
      {
        title: "Temple Thresholds",
        copy:
          "Wood, stone, incense, and shadow hold the spiritual grammar behind the route.",
        src: "/images/cultural-temple-threshold.png",
        alt: "Old Chinese timber temple threshold with incense light and courtyard beyond."
      },
      {
        title: "Tea & Weiqi",
        copy:
          "A quiet table can reveal taste, pace, attention, and how local judgment is shared.",
        src: "/images/cultural-tea-weiqi.png",
        alt: "Chinese tea and weiqi board on an old courtyard table in soft light."
      }
    ]
  },
  china: {
    eyebrow: "How China Becomes Legible",
    title: "Architecture, movement, table culture, and silence.",
    body:
      "The route is not only where you go. It is what someone helps you notice: stone, timber, training, tea, food, weather, timing, and the meaning behind a threshold.",
    items: [
      {
        title: "Old Roads",
        copy:
          "Movement matters: the way into a site can carry as much context as the site itself.",
        src: "/images/cultural-ancient-road.png",
        alt: "Weathered stone road approaching an old Chinese temple gate."
      },
      {
        title: "Old Temples",
        copy:
          "Temple spaces ask for etiquette, patience, and the ability to read atmosphere.",
        src: "/images/cultural-temple-threshold.png",
        alt: "Ancient temple interior threshold with incense and courtyard light."
      },
      {
        title: "Practice",
        copy:
          "Discipline is cultural language: body, repetition, stillness, and mountain rhythm.",
        src: "/images/shaolin-practice-courtyard.png",
        alt: "Shaolin practitioners training quietly in a monastery courtyard."
      },
      {
        title: "Tea & Strategy",
        copy:
          "Tea and weiqi hold a quieter social intelligence: patience, reading, and timing.",
        src: "/images/cultural-tea-weiqi.png",
        alt: "Tea set and weiqi board in a traditional Chinese courtyard."
      }
    ]
  },
  journeys: {
    eyebrow: "Route Language",
    title: "Four routes, four ways into China.",
    body:
      "Shanxi for timber halls and Buddhist history; Shaolin for Chan and practice; Huizhou for villages and tea; Shanghai for a considered arrival.",
    items: [
      {
        title: "Road-Based North",
        copy:
          "Stone roads and old thresholds make northern historical depth tangible.",
        src: "/images/cultural-ancient-road.png",
        alt: "Ancient road and old gate in northern Chinese mountain light."
      },
      {
        title: "Mountain Practice",
        copy:
          "Shaolin reads through restraint, early air, monastery walls, and measured movement.",
        src: "/images/shaolin-practice-courtyard.png",
        alt: "Quiet Shaolin practice culture in a temple courtyard."
      },
      {
        title: "Ink & Tea",
        copy:
          "Huizhou and southern China are often understood through courtyards, tea, water, and pause.",
        src: "/images/cultural-tea-weiqi.png",
        alt: "Tea and weiqi in an old courtyard with pale plaster walls."
      }
    ]
  },
  travelers: {
    eyebrow: "What Travelers Learn To Read",
    title: "The real value is often in the details.",
    body:
      "A host can help a traveler read small but decisive things: when to slow down, how to enter a temple, what a table is saying, and which old road deserves time.",
    items: [
      {
        title: "How To Enter",
        copy:
          "Temple thresholds and local etiquette often matter more than another stop on the map.",
        src: "/images/cultural-temple-threshold.png",
        alt: "Old temple threshold with incense and morning courtyard light."
      },
      {
        title: "How To Slow Down",
        copy:
          "Tea, weiqi, and quiet conversation make room for cultural reading.",
        src: "/images/cultural-tea-weiqi.png",
        alt: "Tea set and weiqi board in a quiet Chinese courtyard."
      },
      {
        title: "How To Move",
        copy:
          "Ancient roads and modern logistics both need timing, judgment, and local steadiness.",
        src: "/images/cultural-ancient-road.png",
        alt: "Stone road leading toward an old Chinese gate and mountains."
      }
    ]
  },
  hosts: {
    eyebrow: "What Hosts Hold",
    title: "A host represents a local world, not a script.",
    body:
      "Good hosts can hold practice, food, architecture, conversation, boundaries, and the dignity of the place without turning culture into performance.",
    items: [
      {
        title: "Practice Without Performance",
        copy:
          "Specialist hosts help serious traditions stay grounded and legible.",
        src: "/images/shaolin-practice-courtyard.png",
        alt: "Shaolin practitioners in quiet dawn training."
      },
      {
        title: "Context At The Table",
        copy:
          "Tea, food, and conversation are part of local intelligence, not filler between sites.",
        src: "/images/cultural-tea-weiqi.png",
        alt: "Chinese tea and weiqi table in an old courtyard."
      },
      {
        title: "Boundaries Of Place",
        copy:
          "Old temples and courtyards ask for restraint, timing, and respect.",
        src: "/images/cultural-temple-threshold.png",
        alt: "Temple threshold with incense smoke and timber columns."
      }
    ]
  },
  trust: {
    eyebrow: "Trust Has A Setting",
    title: "Private access only works when the place is protected.",
    body:
      "Temple etiquette, photography permissions, and a clear role for the visitor matter. Access depends on the people who live, work, or practice there.",
    items: [
      {
        title: "Protected Thresholds",
        copy:
          "Not every place should be entered quickly, loudly, or without context.",
        src: "/images/cultural-temple-threshold.png",
        alt: "Quiet old temple threshold with incense and courtyard light."
      },
      {
        title: "Clear Movement",
        copy:
          "Good route design knows what to open, what to slow, and what to avoid.",
        src: "/images/cultural-ancient-road.png",
        alt: "Ancient stone road approaching an old gate under mountain haze."
      },
      {
        title: "Human Judgment",
        copy:
          "Trust is often built at the table: conversation, pace, taste, and discretion.",
        src: "/images/cultural-tea-weiqi.png",
        alt: "Tea set and weiqi board on a wooden table in a courtyard."
      }
    ]
  },
  inquiry: {
    eyebrow: "Before The Route",
    title: "Start with the layer you want to understand.",
    body:
      "Your first note can be simple: old roads, temple culture, martial discipline, tea, food, family memory, architecture, or the kind of China you keep thinking about.",
    items: [
      {
        title: "Ancient Roads",
        copy:
          "For travelers drawn to movement, geography, old gates, and civilizational weight.",
        src: "/images/cultural-ancient-road.png",
        alt: "Ancient Chinese stone road leading to a temple gate."
      },
      {
        title: "Tea & Weiqi",
        copy:
          "For travelers drawn to taste, pause, strategy, conversation, and inward China.",
        src: "/images/cultural-tea-weiqi.png",
        alt: "Tea and weiqi board in an old Chinese courtyard."
      },
      {
        title: "Temple Culture",
        copy:
          "For travelers drawn to incense, timber halls, practice, silence, and spiritual context.",
        src: "/images/cultural-temple-threshold.png",
        alt: "Old temple threshold with incense vessel and soft courtyard light."
      }
    ]
  }
} as const;

export const futureChinaJourneys = [
  {
    place: "Beijing",
    line: "Power, history, and local life.",
    href: "/china#beijing",
    summary:
      "A future chapter for imperial memory, everyday neighborhoods, food, power, and the cultural reading behind the capital."
  },
  {
    place: "Chengdu",
    line: "Food, tea, and the art of slowing down.",
    href: "/china#chengdu",
    summary:
      "A future chapter for tea houses, Sichuan food culture, conversation, and the softer intelligence of a city that knows how to pause."
  }
];

export const shanxiReferences = [
  "Yungang Grottoes",
  "Hanging Temple",
  "Yingxian Wooden Pagoda",
  "Pingyao Ancient City",
  "Jinci Temple",
  "Mount Wutai",
  "Wang Family Courtyard",
  "Shanxi noodles",
  "Fenjiu",
  "Jin merchant culture",
  "Northern Chinese architecture"
];

export const shaolinReferences = [
  "Shaolin Temple",
  "Songshan / Mount Song",
  "Chan / Zen Buddhism",
  "Martial arts training culture",
  "Morning practice courtyards",
  "Stone pathways",
  "Incense and bells",
  "Timber halls",
  "Practice silhouettes",
  "Quiet mountain air"
];

export const huizhouReferences = [
  "Huizhou villages",
  "White walls and black tiles",
  "Stone lanes",
  "Old houses and courtyards",
  "Ancestral halls",
  "Tea culture",
  "Mountain mist",
  "Huangshan pines and peaks",
  "Streamside villages",
  "Literati atmosphere"
];

export const routePrinciples = [
  "A host who can explain context, not just point at landmarks.",
  "A route that can slow down for food, weather, conversation, or curiosity.",
  "Logistics support for transport, payments, apps, meals, translation, and timing.",
  "A private rhythm that respects the place and the traveler."
];

export const shaolinPrinciples = [
  "Temple atmosphere and Chan heritage interpreted with care.",
  "Mountain roads, stone paths, bells, incense, and morning stillness.",
  "Martial discipline understood as culture, practice, and rhythm.",
  "A private pace that avoids performance energy and stays grounded."
];

export const huizhouPrinciples = [
  "Old villages entered through lanes, courtyards, halls, and quiet context.",
  "Tea, merchant culture, and southern architecture without scenic noise.",
  "Mist, water, white walls, black tiles, and mountain light held together.",
  "A private route that lets the landscape feel almost painted."
];

export const chinaRoutePages = {
  shanxi: {
    eyebrow: "Flagship China Route",
    title: "Shanxi — Ancient China, without the tourist filter.",
    sampleDayTitle: "A day in Datong",
    sampleDayNote: "Give Yungang the whole morning. Save Jinci for a separate day near Taiyuan.",
    image: "/images/shanxi-ancient-grotto.png",
    alt: "Weathered Buddhist grotto stone and old timber temple architecture in Shanxi.",
    body:
      "Shanxi opens a northern China of old stone, Buddhist caves, timber halls, merchant courtyards, noodles, Fenjiu, mountain roads, and history that rewards patient local context.",
    opens: [
      {
        title: "Buddhist depth",
        copy:
          "Yungang Grottoes, Wutai Mountain, temple roads, and the long memory of northern Chinese Buddhism."
      },
      {
        title: "Timber and stone",
        copy:
          "Hanging Temple, Yingxian Wooden Pagoda, old halls, courtyards, and architecture that carries time visibly."
      },
      {
        title: "Jin merchant culture",
        copy:
          "Pingyao, Wang Family Courtyard, old finance, family compounds, and the disciplined taste of inland trade."
      },
      {
        title: "Food as context",
        copy:
          "Noodles, vinegar, Fenjiu, local tables, and the everyday rhythm that makes the route feel grounded."
      }
    ],
    rhythm: [
      "Day 1: Arrival, local orientation, first meal, city rhythm.",
      "Day 2: Core cultural site with careful local context.",
      "Day 3: Private architecture, village, temple, or food route.",
      "Day 4: Slow return, reflection, and optional extension."
    ],
    hostHelps: [
      "Cultural context",
      "Route timing",
      "Food ordering",
      "Translation and local communication",
      "Avoiding superficial tourist traps",
      "Understanding why the sites matter"
    ],
    handles: [
      "Private route shaping",
      "Trusted local host matching",
      "Transport rhythm and road timing",
      "Food, payment, and communication support",
      "Site context without a group-tour script",
      "Optional extensions when the route needs more time"
    ],
    snapshot: [
      { label: "Ideal Length", value: "4–6 days" },
      { label: "Entry", value: "Taiyuan or Datong" },
      { label: "Best For", value: "Yungang caves and timber temples" },
      { label: "Pace", value: "Long drives between sites" },
      { label: "Physical Demand", value: "Steps and uneven ground at older sites. Check step-free access in advance." },
      { label: "Comfort", value: "Check the drive from your hotel to the first temple of the day." },
      { label: "Season", value: "Spring and autumn for walking. Allow for cold days in winter." },
      { label: "Host Role", value: "Ask about the carvings at Yungang or the joinery at Yingxian." }
    ],
    gallery: {
      eyebrow: "Shanxi In Detail",
      title: "Datong, Yingxian, Taiyuan.",
      body:
        "Follow stone and timber from Yungang near Datong, through Yingxian, toward Jinci outside Taiyuan. This is a multi-day direction: road time and opening conditions decide what belongs in the final route.",
      images: [
        {
          title: "Yungang Grottoes — Datong",
          copy:
            "Northern Wei Buddhist carving gives the route its northern starting point. Allow a focused visit, rather than treating the caves as a stop between long drives.",
          src: routePhotography.yungang.src,
          credit: routePhotography.yungang,
          alt: "The open-air Buddha at Cave 20 of Yungang Grottoes near Datong."
        },
        {
          title: "Yingxian Wooden Pagoda",
          copy:
            "The timber pagoda at Fogong Temple offers a different way to read Buddhist architecture. It belongs on a southbound road day; access conditions are checked, not assumed.",
          src: routePhotography.yingxian.src,
          credit: routePhotography.yingxian,
          alt: "Yingxian Wooden Pagoda at Fogong Temple, photographed above its courtyard."
        },
        {
          title: "Jinci — Taiyuan",
          copy:
            "Temple halls, sculpture, and water give the Taiyuan end of the route another register. Choose time here over adding a distant town simply to lengthen the list.",
          src: routePhotography.jinci.src,
          credit: routePhotography.jinci,
          alt: "A stone bridge and buildings on the approach to Jinci in Taiyuan."
        }
      ]
    },
    sampleDay: [
      {
        title: "Morning",
        copy: "At the Yungang caves, pick out a fold in a stone robe. Ask your host how the carving changed under the Northern Wei."
      },
      {
        title: "Noon",
        copy: "Try a few bites of Datong noodles before adding a splash of Shanxi vinegar."
      },
      {
        title: "Afternoon",
        copy: "Stay in Datong for a slower afternoon. If you’re heading south, stop at the Wooden Pagoda in Yingxian."
      },
      {
        title: "Evening",
        copy: "Over dinner, trace tomorrow’s drive with your host and decide where you’d like more time on foot."
      }
    ],
    hostChanges: [
      "Helps decide which old sites deserve time and which can be skipped.",
      "Explains the difference between Buddhist cave art, timber architecture, merchant culture, and everyday northern life.",
      "Keeps road days grounded with food, rest, timing, and local communication."
    ],
    themes: ["Timber halls", "Buddhist sculpture", "Merchant courtyards"],
    practicalNotes: [
      "Some days involve meaningful road time between sites.",
      "Winter can feel stark and powerful; spring and autumn are easier for pacing.",
      "Popular sites need timing around crowds and local traffic.",
      "Older structures, steps, and uneven surfaces can affect walking intensity.",
      "A private car is usually the calmest way to hold the route together.",
      "Local road conditions, opening hours, and weather may change the day.",
      "Better hotel comfort may sit away from the quietest historical texture."
    ],
    fit: {
      question: "Is the drive south worth it?",
      guidance: "Stay in Datong to linger at the Yungang caves. For timber architecture, drive south to Yingxian’s wooden pagoda and save a day for Jinci near Taiyuan.",
      alternative: "shaolin",
      reason: "Prefer to explore Buddhist history on foot? Walk from Shaolin Monastery to the Pagoda Forest."
    },
    ctaLabel: "Shape a Shanxi Route",
    final:
      "A Shanxi route is strongest when it has patience: old roads, old structures, local meals, and a host who can help the past feel legible."
  },
  shaolin: {
    eyebrow: "Dengfeng / Songshan",
    title: "Shaolin — Zen practice, martial discipline, and mountain stillness.",
    sampleDayTitle: "On foot at Shaolin",
    sampleDayNote: "This walk starts at the monastery. Watching martial arts training requires separate permission.",
    image: "/images/shaolin-temple-gate.png",
    alt: "Shaolin Temple courtyard beneath Songshan mountain haze in restrained morning light.",
    body:
      "Shaolin is not a spectacle route. The deeper chapter is Chan Buddhism, martial discipline, mountain paths, morning courtyards, breath, silence, and the body as a cultural language.",
    opens: [
      {
        title: "Chan atmosphere",
        copy:
          "Temple spaces, incense, bells, timber halls, and the spiritual grammar around Shaolin."
      },
      {
        title: "Songshan mountain rhythm",
        copy:
          "Stone paths, slopes, early air, and mountain movement held at a quieter pace."
      },
      {
        title: "Martial discipline",
        copy:
          "Practice understood as training, repetition, culture, and attention rather than performance."
      },
      {
        title: "Local interpretation",
        copy:
          "A host helps separate living tradition from staged tourism and surface-level kung fu imagery."
      }
    ],
    rhythm: [
      "Day 1: Arrival in Dengfeng, local orientation, quiet meal.",
      "Day 2: Shaolin and surrounding temple atmosphere with context.",
      "Day 3: Songshan paths, practice culture, and slower observation.",
      "Day 4: Morning reflection, optional extension, return."
    ],
    hostHelps: [
      "Temple context",
      "Local pacing",
      "Training culture interpretation",
      "Food and transport rhythm",
      "Translation and etiquette",
      "Avoiding performance-heavy tourist energy"
    ],
    handles: [
      "Private route shaping around Dengfeng and Songshan",
      "Trusted host support for temple and mountain context",
      "Timing that avoids loud performance energy where possible",
      "Transport, food, payment, and practical local support",
      "Interpretation of practice culture with restraint",
      "Optional quiet extensions for more time in the mountains"
    ],
    snapshot: [
      { label: "Ideal Length", value: "3–5 days" },
      { label: "Entry", value: "Zhengzhou or Luoyang" },
      { label: "Best For", value: "Chan Buddhism and martial arts" },
      { label: "Pace", value: "Steps and mountain paths" },
      { label: "Physical Demand", value: "Stairs on temple grounds and exposed mountain paths" },
      { label: "Comfort", value: "A base in Dengfeng leaves room to change the mountain walk." },
      { label: "Season", value: "Consider spring or autumn for walking on Songshan." },
      { label: "Host Role", value: "Discuss temple etiquette and the relationship between Chan and martial practice." }
    ],
    gallery: {
      eyebrow: "Around Shaolin",
      title: "Shaolin, the Pagoda Forest, Songyang.",
      body:
        "Pair Shaolin and its nearby Pagoda Forest, then leave a separate Dengfeng visit for Songyang Academy. Songshan walking is chosen around weather and comfort, not added automatically.",
      images: [
        {
          title: "Shaolin Monastery — Dengfeng",
          copy:
            "Begin with the monastery and Chan heritage before discussing practice. Training visits require permission and an agreed role for the visitor; private access is not implied.",
          src: routePhotography.shaolin.src,
          credit: routePhotography.shaolin,
          alt: "The historic gate of Shaolin Monastery in Dengfeng."
        },
        {
          title: "Pagoda Forest",
          copy:
            "The funerary pagodas near the monastery place generations of Buddhist practice in view. Leave room to walk and understand their purpose, rather than making them a photo backdrop.",
          src: routePhotography.pagoda.src,
          credit: routePhotography.pagoda,
          alt: "Historic brick pagodas in the Pagoda Forest near Shaolin Monastery."
        },
        {
          title: "Songyang Academy — Dengfeng",
          copy:
            "A separate academy visit brings learning and scholarly tradition into the conversation. It offers a counterpoint to the monastery without turning the day into a checklist.",
          src: routePhotography.songyang.src,
          credit: routePhotography.songyang,
          alt: "Courtyard buildings at Songyang Academy with the mountains behind."
        }
      ]
    },
    sampleDay: [
      {
        title: "Morning",
        copy: "Before you enter Shaolin Monastery, ask your host about temple etiquette and the place of Chan in daily life."
      },
      {
        title: "Noon",
        copy: "Pause for a simple local lunch. Decide over tea how much farther you’d like to walk."
      },
      {
        title: "Afternoon",
        copy: "If you’re comfortable walking on, visit the Pagoda Forest. Look for differences in the shapes of the towers."
      },
      {
        title: "Evening",
        copy: "Back in Dengfeng, check the mountain weather with your host before choosing a path on Songshan for tomorrow."
      }
    ],
    hostChanges: [
      "Separates living practice culture from staged martial tourism.",
      "Helps read temple etiquette, Chan language, practice rhythm, and mountain pacing.",
      "Shapes the day around quiet observation rather than constant performance."
    ],
    themes: ["Monastery life", "Martial arts", "Songshan walks"],
    practicalNotes: [
      "The area can become crowded around holidays and school travel periods.",
      "Mountain paths and temple grounds may involve stairs, stone surfaces, and weather exposure.",
      "Some practice access requires careful expectation-setting and advance planning.",
      "A private car is useful for Dengfeng, Songshan, and any Luoyang extension.",
      "A quiet route should avoid overfilling the day with staged shows.",
      "Weather, training schedules, and crowd control may change what is possible locally.",
      "Early mornings often carry the best atmosphere."
    ],
    fit: {
      question: "How far would you like to walk?",
      guidance: "Walk from the monastery to the Pagoda Forest. Add a day for the Songshan paths if the weather holds. Watching martial arts training requires separate permission.",
      alternative: "shanxi",
      reason: "For stone carvings and timber halls, follow the road through Shanxi from Datong to Yingxian."
    },
    ctaLabel: "Enter Shaolin with Context",
    final:
      "Mountain time and practice set the pace, with a host who knows when context helps and when to leave room for observation."
  },
  huizhou: {
    eyebrow: "Huizhou / Huangshan",
    title: "Huizhou — Hidden villages, ink landscapes, and the road to Huangshan.",
    sampleDayTitle: "Following water through Hongcun",
    sampleDayNote: "Leave Huangshan for a separate day when the weather suits a mountain walk.",
    image: "/images/huizhou-rain-courtyard.png",
    alt: "A rain-washed Huizhou lane with white walls, dark tiled roofs, and mountain mist.",
    body:
      "Huizhou opens a quieter southern China of white walls, black tiles, ancestral halls, mountain mist, tea, old merchant culture, and landscapes that can feel almost painted.",
    opens: [
      {
        title: "Village texture",
        copy:
          "Stone lanes, streamside houses, courtyards, old doorways, and the feeling of places held by time."
      },
      {
        title: "Ancestral culture",
        copy:
          "Halls, family memory, merchant histories, and the social architecture behind the white walls."
      },
      {
        title: "Tea and mountain light",
        copy:
          "Tea tables, weather, mist, Huangshan atmosphere, and slow attention to regional beauty."
      },
      {
        title: "Literati mood",
        copy:
          "Ink, paper, scholar taste, restraint, and the inward elegance of southern built culture."
      }
    ],
    rhythm: [
      "Day 1: Arrival, village orientation, tea, and first local meal.",
      "Day 2: Stone lanes, ancestral halls, and architecture with context.",
      "Day 3: Huangshan light, mountain rhythm, or a slower village route.",
      "Day 4: Courtyard morning, reflection, and optional extension."
    ],
    hostHelps: [
      "Village context",
      "Tea and food choices",
      "Route timing around weather and light",
      "Local etiquette",
      "Translation and conversation",
      "Avoiding loud scenic tourism"
    ],
    handles: [
      "Private route shaping through villages, halls, tea, and mountain light",
      "Trusted local interpretation of clan halls and merchant culture",
      "Timing around weather, mist, crowds, and slower village rhythm",
      "Transport, meals, payments, and practical communication",
      "Context that keeps Huangshan from becoming only a scenic checklist",
      "Optional extensions for tea, architecture, or quieter lanes"
    ],
    snapshot: [
      { label: "Ideal Length", value: "4–6 days" },
      { label: "Entry", value: "Huangshan or Hangzhou" },
      { label: "Best For", value: "Hongcun, tea and ancestral halls" },
      { label: "Pace", value: "Village walks and tea breaks" },
      { label: "Physical Demand", value: "Uneven stone lanes in the villages. Mountain paths are optional." },
      { label: "Comfort", value: "Check the walk from the nearest car drop-off to your door." },
      { label: "Season", value: "Spring and autumn for village walks. Rain can change mountain plans." },
      { label: "Host Role", value: "Ask how merchant families shaped the courtyards and ancestral halls." }
    ],
    gallery: {
      eyebrow: "Village & Mountain",
      title: "Hongcun, Xidi, and a considered mountain day.",
      body:
        "Huizhou can also follow a stay in Shanghai. Start in Hongcun and Xidi, with Huangshan added when weather and route length allow. A mountain day has its own transfer, walking, and overnight decisions; it is not another village stop.",
      images: [
        {
          title: "Hongcun — Yi County",
          copy:
            "Moon Pond, water channels, and village lanes introduce the relationship between houses, communal space, and the surrounding landscape. Start at a pace that leaves room to look.",
          src: routePhotography.hongcun.src,
          credit: routePhotography.hongcun,
          alt: "White-walled houses and an ancestral hall reflected in Hongcun Moon Pond."
        },
        {
          title: "Xidi — Yi County",
          copy:
            "Stone lanes and merchant houses give another reading of Huizhou architecture. Select houses and halls for their meaning, with tea and a local meal between visits.",
          src: routePhotography.xidi.src,
          credit: routePhotography.xidi,
          alt: "A stone lane and traditional white-walled houses in Xidi village."
        },
        {
          title: "Huangshan — Optional Mountain Chapter",
          copy:
            "Granite peaks and pines change the physical demands of the route. Weather, stairs, transport, and room availability are checked before a mountain stay is proposed.",
          src: routePhotography.huangshan.src,
          credit: routePhotography.huangshan,
          alt: "Pine trees and granite scenery at Huangshan."
        }
      ]
    },
    sampleDay: [
      {
        title: "Morning",
        copy: "Start at Moon Pond. Follow a channel into the lanes and see where the water passes close to the houses."
      },
      {
        title: "Noon",
        copy: "Ask what vegetables are in season and whether there’s local river fish for the table."
      },
      {
        title: "Afternoon",
        copy: "Linger over the carvings around one doorway. If you’d like to compare two villages, continue by car to Xidi."
      },
      {
        title: "Evening",
        copy: "Take a short walk beside the stream, or settle in for tea as the light fades."
      }
    ],
    hostChanges: [
      "Turns white walls and black tiles into social history rather than scenery.",
      "Reads ancestral halls, clan memory, merchant culture, and the logic of village lanes.",
      "Adjusts the route around mist, light, tea, crowds, and the slower tempo of the region."
    ],
    themes: ["Ancestral halls", "Tea and mountains", "Village architecture"],
    practicalNotes: [
      "Weather shapes the route; mist can be part of the beauty, not a flaw.",
      "Some village lanes are narrow, uneven, or best entered slowly.",
      "Huangshan-related days require crowd timing and physical expectation-setting.",
      "Tea, halls, and quieter interiors may require advance coordination.",
      "A private car helps connect villages, tea areas, and mountain access without rushing.",
      "Rain, mist, local repairs, and village access can change the day.",
      "The strongest route leaves space between villages rather than stacking stops."
    ],
    fit: {
      question: "Villages or a mountain day?",
      guidance: "Stay in Hongcun for the waterways, carved doorways and tea. For a walk on Huangshan, set aside a separate day and let the weather decide when to go.",
      alternative: "shanghai",
      reason: "With just two days, try Shanghai’s riverfront and the streets around Wukang Road."
    },
    ctaLabel: "Begin a Huizhou Chapter",
    final:
      "A Huizhou route is strongest when it stays intimate: a lane, a cup of tea, a hall, a mountain cloud, and a host who can explain what the quiet contains."
  },
  shanghai: {
    eyebrow: "Shanghai First Stop",
    title: "Shanghai — Your first stop, and more.",
    sampleDayTitle: "A first day in Shanghai",
    sampleDayNote: "Arriving late? Start with dinner and save the river walk for the next day.",
    image: "/images/shanghai-bund-walk.png",
    alt: "A quiet early evening walk along the Bund in Shanghai with historic riverfront architecture.",
    routeNote:
      "Settle into Shanghai, then continue into China with confidence.",
    body:
      "Begin with the Bund, dinner chosen for your appetite and privacy, and a quieter end to the evening. Arrival, transport, ordering, and onward plans are shaped around your time and energy, with a local host where useful.",
    opens: [
      {
        title: "The Bund, Read Slowly",
        copy:
          "A river walk paced for light and context: treaty-port facades, banking houses, colonial tension, Pudong across the water, and the choreography of a city that performs power without explaining itself."
      },
      {
        title: "A Table With Judgment",
        copy:
          "A restaurant chosen for discretion, food intelligence, and room tone. The host handles ordering, pace, dietary needs, payment, and the moments when conversation should stay private."
      },
      {
        title: "A Quiet After-Dark Door",
        copy:
          "After dinner, the city narrows: an old lane, a terrace, a listening room, a river edge, or a small door selected for atmosphere rather than display."
      },
      {
        title: "Arrival Without Friction",
        copy:
          "The first practical layer — apps, payments, transport, jet lag, luggage, language, and onward timing — is made calm enough that the city can be read."
      }
    ],
    rhythm: [
      "Day 1: Arrival, airport or station support, payment setup, first orientation, and a calm table.",
      "Day 2: Bund walk, city reading, private dining, and an after-dark ending shaped around comfort.",
      "Day 3: Food, design, lane texture, business context, or onward route preparation.",
      "Day 4: Optional extension or departure toward Huizhou, Shanxi, Shaolin, Beijing, or Hangzhou."
    ],
    hostHelps: [
      "Arrival and payment setup",
      "Bund architectural and political context",
      "Private dining selection and ordering",
      "Transport, apps, and translation",
      "Discreet after-dark pacing",
      "Onward route confidence"
    ],
    handles: [
      "Private Shanghai route shaping for international arrivals",
      "Trusted local host matching for arrival, food, and city reading",
      "Bund walk timing around weather, light, crowds, jet lag, and traveler energy",
      "Private-table selection, booking support, ordering, dietary notes, and payment flow",
      "After-dark ending shaped around comfort, safety, privacy, and taste",
      "Onward China logistics once the traveler is grounded"
    ],
    snapshot: [
      { label: "Ideal Length", value: "2–4 days" },
      { label: "Entry", value: "Pudong, Hongqiao or rail" },
      { label: "Best For", value: "The Bund, dinner and a night walk" },
      { label: "Pace", value: "Short walks after your flight" },
      { label: "Physical Demand", value: "Mostly on foot along the river, with stops for rest" },
      { label: "Comfort", value: "Choose a first dinner within easy reach of your hotel." },
      { label: "Season", value: "Autumn and spring for easier walking and river light" },
      { label: "Host Role", value: "Ask for help with local payments, ordering dinner or onward travel." }
    ],
    gallery: {
      eyebrow: "Three Parts Of Shanghai",
      title: "The Bund, dinner, after dark.",
      body:
        "Begin on the Bund, choose a separate walk around Wukang Road or the Old City, and build the table and evening around your arrival energy. Yu Garden is a daytime option, not a promise of after-hours entry.",
      images: [
        {
          title: "The Bund — Huangpu River",
          copy:
            "Walk the riverfront with context for its buildings and history, timed around light, weather, and your first day in the city.",
          src: routePhotography.bund.src,
          credit: routePhotography.bund,
          alt: "Historic riverfront buildings and the pedestrian promenade on Shanghai's Bund."
        },
        {
          title: "Wukang Road — A Different City Pace",
          copy:
            "Residential architecture and shaded streets offer a slower counterpart to the riverfront. Restaurant choice nearby starts with appetite, privacy, and dietary needs, not a status list.",
          src: routePhotography.wukang.src,
          credit: routePhotography.wukang,
          alt: "Tree-lined Wukang Road and residential architecture in Shanghai."
        },
        {
          title: "Yu Garden — The Old City",
          copy:
            "A garden visit adds another layer before dinner or an evening walk. Entry and availability are checked before anything is confirmed; a quieter night ending is planned separately.",
          src: routePhotography.yuyuan.src,
          credit: routePhotography.yuyuan,
          alt: "Traditional buildings, rockwork, and a pond inside Yu Garden in Shanghai."
        }
      ]
    },
    sampleDay: [
      {
        title: "Morning",
        copy: "Leave your bags at the hotel. After a rest, walk with your host to a nearby café and try paying locally."
      },
      {
        title: "Noon",
        copy: "Choose a dish from the lunch menu with your host and learn how to order it again."
      },
      {
        title: "Afternoon",
        copy: "On the Bund, look up at the old trading houses, then across the river to Pudong. What catches your eye?"
      },
      {
        title: "Evening",
        copy: "Choose a quiet table for dinner. If you’d prefer a private room, your host can check availability in advance."
      }
    ],
    hostChanges: [
      "Makes the first 24 hours legible: payment, movement, food, etiquette, and city signals.",
      "Explains the Bund as architecture, finance, political memory, and river geography instead of a skyline stop.",
      "Turns dinner and night from “where should we go” into a sequence shaped by taste, privacy, safety, and energy."
    ],
    themes: ["Riverfront architecture", "Private dining", "City life after dark"],
    practicalNotes: [
      "Shanghai is useful as a first China stop before deeper regional routes.",
      "The Bund walk is best timed around weather, light, crowds, and jet lag.",
      "Good dining requires taste-fit, privacy needs, dietary notes, and booking lead time.",
      "After-dark endings should be shaped around comfort, safety, privacy, and discretion.",
      "Traffic, rain, event schedules, and restaurant availability can change the sequence.",
      "This route should not become a bar crawl, skyline checklist, or shopping route.",
      "Shanghai can connect naturally onward to Huizhou, Hangzhou, Beijing, Shanxi, or Shaolin."
    ],
    fit: {
      question: "What fits on your first evening?",
      guidance: "Walk the Bund before dinner if you land early. After a late arrival, choose a table near your hotel and save the river for tomorrow. A private room depends on availability.",
      alternative: "huizhou",
      reason: "With four to six days, head to Huizhou for Hongcun’s waterways and the old houses of Xidi."
    },
    ctaLabel: "Shape a Shanghai Route",
    final:
      "Tell us when you arrive, how much time you have, and what would make the first days easier. We review the Bund walk, dining, evening plans, and onward travel before confirming scope or availability."
  }
} as const;

export const chinaSupportPages = {
  "local-hosts": {
    eyebrow: "Local Support",
    title: "Local Hosts",
    subheadline: "Local judgment for travelers who want more than movement.",
    body:
      "Localhost hosts are thoughtful locals with taste, patience, cultural awareness, and real knowledge of their city. They help travelers understand the streets, food, rhythms, etiquette, local habits, and quiet details that make China feel legible.",
    intro: {
      eyebrow: "Not Scripted Guides",
      title: "Standard guides explain landmarks. Local hosts explain context.",
      lead:
        "A Localhost host is selected for judgment, communication, and fit.",
      body:
        "They help travelers understand why a place matters, how people live there, what to notice, what to avoid, and how to move with confidence."
    },
    plainSection: {
      eyebrow: "Plain Meaning",
      title: "What a host changes in practice.",
      cards: [
        {
          title: "You have someone to read the room",
          copy:
            "A host helps with etiquette, timing, mood, and small social cues that are hard to read as a visitor."
        },
        {
          title: "Meals stop feeling like tests",
          copy:
            "Ordering, pacing, dietary needs, payment, and what the food means locally can be handled calmly."
        },
        {
          title: "The day can adjust without panic",
          copy:
            "Weather, traffic, fatigue, crowds, or a better local option can change the day without making it feel broken."
        }
      ]
    },
    listSection: {
      eyebrow: "What A Host Can Help With",
      title: "The judgment layer of local support.",
      items: [
        "Cultural context",
        "Local food and restaurant choices",
        "Neighborhood rhythm",
        "Translation support",
        "Practical local habits",
        "Payment, app, and transport help",
        "Social etiquette",
        "Real-time adjustment during the day"
      ]
    },
    principleSection: {
      eyebrow: "The Host Standard",
      title: "Trusted, calm, and locally grounded.",
      cards: [
        {
          title: "Trusted and discreet",
          copy:
            "A host should make the traveler feel welcomed without turning the day into performance."
        },
        {
          title: "Culturally aware",
          copy:
            "They can read the place, the traveler, and the moment with care."
        },
        {
          title: "Patient and calm",
          copy:
            "Good local support lowers friction without rushing the rhythm of the day."
        },
        {
          title: "Tastefully local",
          copy:
            "The standard is real knowledge, quiet judgment, and a grounded sense of place."
        }
      ]
    },
    final: {
      eyebrow: "Localhost China",
      title: "A local way to understand China.",
      body:
        "The right host can turn a day from movement into understanding: a road, a meal, a small habit, a better choice, and the context that makes it meaningful.",
      primaryLabel: "Request a Private Route",
      primaryHref:
        "/inquiry?type=traveler&route=china-general&sourcePage=%2Fchina%2Flocal-hosts&sourceLabel=Local%20Hosts%20support%20page",
      secondaryLabel: "Back to China",
      secondaryHref: "/china"
    }
  },
  "private-routes": {
    eyebrow: "Private Routes",
    title: "Routes shaped around curiosity, not checklists.",
    subheadline: "A private China journey should move at the traveler’s pace.",
    body:
      "Localhost routes are shaped around the traveler’s interests, rhythm, time, comfort, and curiosity. The goal is not to collect attractions, but to build a way into China that feels coherent, practical, and locally grounded.",
    intro: {
      eyebrow: "Not A Fixed Itinerary",
      title: "A route can slow down, sharpen, or shift with the day.",
      lead:
        "Private routes work best when they can respond to the traveler and the place.",
      body:
        "A route can slow down for food, weather, conversation, fatigue, or unexpected curiosity. It can also become sharper and more efficient for business travelers, families, alumni groups, founders, or cultural travelers with limited time."
    },
    plainSection: {
      eyebrow: "Plain Meaning",
      title: "What private route design really means.",
      cards: [
        {
          title: "You do not start from a menu",
          copy:
            "The route begins with your timing, comfort, curiosity, constraints, and the kind of China you want to understand."
        },
        {
          title: "The plan has room to breathe",
          copy:
            "A good route can leave space for food, weather, rest, conversation, and one deeper site instead of five shallow stops."
        },
        {
          title: "Local reality shapes the route",
          copy:
            "Opening hours, road time, crowds, host fit, table availability, and weather matter before anything is confirmed."
        }
      ]
    },
    cardSection: {
      eyebrow: "Route Styles",
      title: "Four ways into China.",
      cards: [
        {
          title: "Ancient China",
          copy:
            "Temples, old towns, courtyards, caves, timber architecture, and northern civilization."
        },
        {
          title: "Modern China",
          copy:
            "Street-level Shanghai, design, food, neighborhoods, business culture, and daily life."
        },
        {
          title: "Spiritual China",
          copy:
            "Shaolin, Songshan, Buddhist mountains, temples, silence, discipline, and morning practice."
        },
        {
          title: "Poetic China",
          copy:
            "Huizhou villages, Huangshan light, tea, ancestral halls, mist, and literati aesthetics."
        }
      ]
    },
    listSection: {
      eyebrow: "How Routes Are Shaped",
      title: "Built around the traveler, then grounded locally.",
      items: [
        "Traveler background",
        "Travel dates",
        "Pace and comfort level",
        "Cultural interests",
        "Food preferences",
        "Mobility and logistics needs",
        "Language needs",
        "Desired level of privacy",
        "Business, family, solo, or group context"
      ]
    },
    final: {
      eyebrow: "Signature China Routes",
      title: "Start with the route that feels alive.",
      body:
        "Shanxi, Shaolin, Huizhou, and Shanghai are starting points. The real route is shaped by the traveler’s curiosity, timing, food, movement, and judgment.",
      primaryLabel: "Request a Private Route",
      primaryHref:
        "/inquiry?type=traveler&route=china-general&sourcePage=%2Fchina%2Fprivate-routes&sourceLabel=Private%20Routes%20support%20page",
      secondaryLabel: "Explore Signature China Routes",
      secondaryHref: "/journeys"
    }
  },
  "seamless-logistics": {
    eyebrow: "Seamless Logistics",
    title: "We handle the local complexity.",
    subheadline: "China is easy to visit. It is harder to navigate well.",
    body:
      "Payments, transport, restaurant decisions, language, local apps, timing, traffic, and city rhythm can shape the entire journey. Localhost helps travelers move through China with less friction and more confidence.",
    intro: {
      eyebrow: "The Invisible Work",
      title: "The best journey often feels effortless because the details are already held.",
      lead:
        "Good support is practical, quiet, and usually invisible when it is working.",
      body:
        "Behind a calm day are choices about timing, traffic, restaurants, translation, local apps, payments, station entrances, and the small adjustments that make travel feel less brittle."
    },
    plainSection: {
      eyebrow: "Plain Meaning",
      title: "What logistics support can remove.",
      cards: [
        {
          title: "Payment and app friction",
          copy:
            "China can be app-heavy. We help think through payment setup, ride-hailing, translation, and the moments where visitors get stuck."
        },
        {
          title: "Transport decisions",
          copy:
            "Private car, rail, walking time, station entrances, luggage, and road timing can be arranged around comfort and purpose."
        },
        {
          title: "Day-of adjustments",
          copy:
            "Traffic, rain, restaurant changes, energy, and crowd rhythm can be handled without turning the day into problem-solving."
        }
      ]
    },
    listSection: {
      eyebrow: "What Logistics May Include",
      title: "Practical support for moving through China well.",
      items: [
        "Private cars and drivers",
        "Airport and station coordination",
        "Restaurant selection and booking support",
        "Translation and local communication",
        "Payment and app support",
        "Local transport guidance",
        "Route timing",
        "Weather and crowd adjustment",
        "Day-of coordination",
        "Practical help for first-time China travelers"
      ]
    },
    principleSection: {
      eyebrow: "Why It Matters In China",
      title: "Local fluency changes the quality of the day.",
      cards: [
        {
          title: "Less friction",
          copy:
            "Travelers can focus on the place instead of constantly solving local mechanics."
        },
        {
          title: "More confidence",
          copy:
            "Support around payments, language, timing, and movement makes the day feel steadier."
        },
        {
          title: "Better rhythm",
          copy:
            "A local layer helps the route respond to traffic, weather, energy, and the city itself."
        },
        {
          title: "Deeper attention",
          copy:
            "When logistics are handled, there is more room for context, food, conversation, and understanding."
        }
      ]
    },
    final: {
      eyebrow: "Localhost China",
      title: "Move with more confidence.",
      body:
        "The traveler may be able to visit alone, but the right local support can change the confidence, depth, and texture of the entire journey.",
      primaryLabel: "Request a Private Route",
      primaryHref:
        "/inquiry?type=traveler&route=china-general&sourcePage=%2Fchina%2Fseamless-logistics&sourceLabel=Seamless%20Logistics%20support%20page",
      secondaryLabel: "Back to China",
      secondaryHref: "/china"
    }
  },
  "real-access": {
    eyebrow: "Real Access",
    title: "The parts of China that rarely fit a checklist.",
    subheadline: "Real access is not about exclusivity. It is about context.",
    body:
      "Localhost helps travelers enter the quieter layers of China: neighborhood rhythms, family-run restaurants, local conversations, daily habits, regional food, old streets, private routes, and the local details that make a place legible.",
    intro: {
      eyebrow: "Beyond Attractions",
      title: "The deeper journey often happens between the famous places.",
      lead:
        "Attractions can be meaningful, but they are only one layer.",
      body:
        "The deeper journey often happens on the road, at the table, in a lane, through a host’s explanation, or in a small local decision that changes the day."
    },
    plainSection: {
      eyebrow: "Plain Meaning",
      title: "Real access is ordinary life made legible.",
      cards: [
        {
          title: "A better table, not a staged scene",
          copy:
            "A host may choose a simple restaurant, private room, tea table, or family-run place because it fits the traveler and the day."
        },
        {
          title: "A place explained at the right depth",
          copy:
            "A lane, temple, market, courtyard, or neighborhood becomes clearer when someone explains what to notice and what not to force."
        },
        {
          title: "Permission before access",
          copy:
            "A visit depends on invitation, permission, and the boundaries of the people who live or work there. Access is discussed before it is confirmed."
        }
      ]
    },
    listSection: {
      eyebrow: "What Real Access Can Look Like",
      title: "Ordinary details, understood with care.",
      items: [
        "A meal chosen by a host who understands local taste",
        "A neighborhood walked at the right hour",
        "A route adjusted because the host knows the road",
        "A temple, village, or courtyard explained with context",
        "Local etiquette that makes the traveler feel more confident",
        "A conversation that turns a place from scenery into memory",
        "A slower moment that a standard route would skip"
      ]
    },
    principleSection: {
      eyebrow: "What Real Access Is Not",
      title: "No gimmicks, no staged authenticity.",
      cards: [
        {
          title: "Not staged VIP treatment",
          copy:
            "Real access is not paid theater or a borrowed sense of importance."
        },
        {
          title: "Not tourist traps",
          copy:
            "It avoids shopping stops, staged local culture, and performative authenticity."
        },
        {
          title: "Not novelty hunting",
          copy:
            "The point is not novelty. The point is context, timing, taste, and trust."
        },
        {
          title: "Not spectacle",
          copy:
            "The most meaningful layer can be quiet: a table, a lane, a habit, or an explanation."
        }
      ]
    },
    final: {
      eyebrow: "Localhost China",
      title: "Enter the quieter layers.",
      body:
        "Real access is the difference between seeing a place and understanding the texture of how people live there.",
      primaryLabel: "Request a Private Route",
      primaryHref:
        "/inquiry?type=traveler&route=china-general&sourcePage=%2Fchina%2Freal-access&sourceLabel=Real%20Access%20support%20page",
      secondaryLabel: "Explore China Routes",
      secondaryHref: "/journeys"
    }
  }
} as const;

export type ChinaSupportSlug = keyof typeof chinaSupportPages;
