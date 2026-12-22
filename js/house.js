export const teams = [
  {
    id: "jamaica",
    name: "Jamaica",
    colour: "#e2b43a",
    crest: "assets/jamaica.jpg",
    ink: "#1a1404",
    players: [
      { id: "mike", name: "Mike" },
      { id: "lenny", name: "Lenny" },
      { id: "mahi", name: "Mahi" },
      { id: "ma", name: "Ma" },
      { id: "shireen", name: "Shireen" }
    ]
  },
  {
    id: "barbados",
    name: "Barbados",
    colour: "#3d7ec4",
    crest: "assets/barbados.jpg",
    ink: "#f4f8ff",
    players: [
      { id: "lee", name: "Lee" },
      { id: "kaily", name: "Kaily" },
      { id: "losh", name: "Losh" },
      { id: "vassi", name: "Vassi" },
      { id: "trivesh", name: "Trivesh" }
    ]
  },
  {
    id: "trinidad",
    name: "Trinidad",
    colour: "#d4534c",
    crest: "assets/trinidad.jpg",
    ink: "#fff6f5",
    players: [
      { id: "seshni", name: "Seshni" },
      { id: "tracy", name: "Tracy" },
      { id: "sadhana", name: "Sadhana" },
      { id: "angath", name: "Angath" },
      { id: "jaden", name: "Jaden" }
    ]
  },
  {
    id: "bahamas",
    name: "Bahamas",
    colour: "#1f9a90",
    crest: "assets/bahamas.jpg",
    ink: "#04211e",
    players: [
      { id: "premie", name: "Premie" },
      { id: "liyah", name: "Liyah" },
      { id: "shanelle", name: "Shanelle" },
      { id: "antan", name: "Antan" },
      { id: "thatha", name: "Thatha" }
    ]
  }
];

export const notes = [
  "Mahi plays with a partner, or takes the easier mark.",
  "Ma, Losh and Thatha take the short course or a chair.",
  "Spoon snap pairs people of a similar age."
];

export const poses = [
  { id: "wall-sit", name: "Wall-sit", seated: "Seated march, knees lifting" },
  { id: "tree", name: "Tree pose", seated: "Seated ankle alphabet" },
  { id: "warrior", name: "Warrior II", seated: "Seated twist" },
  { id: "chair", name: "Chair pose", seated: "Hands on knees, slow breath count" },
  { id: "flamingo", name: "Flamingo", seated: "Seated heel lifts" },
  { id: "hero", name: "Superhero", seated: "Arms wide, hold the smile" }
];

export const bounties = [
  { id: "thatha", name: "Thatha laughing", detail: "A real laugh, not a pose he hates." },
  { id: "cheer", name: "The veranda cheer", detail: "The whole team in one frame. Chairs count. One wave at the camera." },
  { id: "generations", name: "Oldest and youngest", detail: "The oldest and the youngest on your team, side by side." },
  { id: "shadow", name: "Shadow animal", detail: "Hands on a wall. Make your team's animal if you can." },
  { id: "sky", name: "The sky right now", detail: "Point the phone up. Cloud, moon, or just blue." },
  { id: "blue-bird", name: "Blue bird", detail: "Any blue bird, on purpose." },
  { id: "sunset", name: "Four colours at sunset", detail: "Gold, blue, red, and teal in one frame." },
  { id: "meal", name: "Meal mid-cook", detail: "The pot, the hands, the steam." },
  { id: "shell", name: "A shell with a face", detail: "The face can be generous." },
  { id: "decoration", name: "Christmas, out of place", detail: "A decoration where it does not belong." },
  { id: "sign", name: "The estate sign", detail: "Caribbean Estates, readable." },
  { id: "pose-photo", name: "Someone mid-pose", detail: "The hold, caught in the act." }
];

const play = {
  "elder-freeze": {
    blurb: "An Elder shouts FREEZE. The whole house locks mid-pose.",
    about: "Play, dance, argue about pudding — then an Elder yells FREEZE, claps, or rings a bell, and everyone locks dead still until UNFREEZE. No wobble, no giggle, no dropping the pose. Flinch or crack up and you are out; last statues standing, or the pose the Elders love most, take the points.",
    how: "Elder calls FREEZE at any moment. Hold the pose. Last still, or best pose, wins."
  },
  "sock-toss": {
    blurb: "Socks fly. The bucket keeps score. Bounce-outs do not count.",
    about: "Park a bucket, draw a throwing line, and give each house ten rolled-sock shots. A sock that stays in is a point; a dramatic bounce-out is just theatre. Elders step closer, Mahi gets a wider bucket, and the fullest bucket takes the round.",
    how: "Ten throws. Count socks that stay in. Highest wins."
  },
  parade: {
    blurb: "Colours on. Fifteen seconds of house pride. Elders pick the order.",
    about: "Gold, blue, red, teal — dress the house and march in like you mean it. Then one cheer, chant, clap storm, or stolen chorus, fifteen seconds, no encore. Elders rank the four parades. First place swagger takes the cup points.",
    how: "One short cheer in house colour. Elders rank 1st to 4th."
  },
  trivia: {
    blurb: "Ten questions. Islands, Christmas, and family lore. Shout as one.",
    about: "Someone reads ten questions about the Caribbean, Christmas, or stories this family actually lived. The house huddles and gives one answer — Elders can captain so nobody steamrolls Ma. Most right answers wins.",
    how: "Ten questions. Write how many the house got right."
  },
  "egg-spoon": {
    blurb: "Egg on a spoon. Fast feet. One drop only restarts that runner.",
    about: "Balance an egg or ping-pong ball and walk the course like the floor is lava. Drop it and only that runner restarts their leg. Ma, Losh, and Thatha take the short path; Mahi walks with a partner. Fastest house home wins.",
    how: "Time the house in seconds. Lowest time wins."
  },
  balloons: {
    blurb: "Toss, catch, step back. Last dry pair standing takes it.",
    about: "Two players toss a water balloon — or a soft ball if the veranda wants to stay dry. After every clean catch both take one step back. Miss or burst and that pair is done. Furthest last catch wins. Sitting tosses count.",
    how: "Write steps apart on the last good catch. Further wins."
  },
  beanbag: {
    blurb: "Three throws. The far zone is worth five. Don't bottle it.",
    about: "Mark bowls or floor zones worth 1, 3, and 5. Each player gets three beanbags, socks, or small balls. Younger arms stand further back. Add the house total. Highest pile of points wins.",
    how: "Three throws each. Write the house total."
  },
  "cup-stack": {
    blurb: "Pyramid up, pyramid down, beat the minute.",
    about: "Two players, a pile of plastic cups, sixty seconds. Build the pyramid, then unstack it into one nest — that full up-and-down is one stack. Sitting is legal. Most finished stacks wins.",
    how: "Sixty seconds. Count full stacks. More wins."
  },
  charades: {
    blurb: "No talking. Big arms. The house has to guess the chaos.",
    about: "One actor, zero words, no pointing at the real thing. Christmas, the estate, films, and family jokes only. About a minute each, rotate the stage. Most guessed wins.",
    how: "Silent acting. Write how many the house guessed."
  },
  thirty: {
    blurb: "Thirty seconds. Describe it. Never say the name.",
    about: "One talker, thirty seconds, as many family names as the house can shout back. Describe the food, the drive, the beach, Christmas with Ma — just never say the word itself. Five rounds, rotate the mouth. Highest total wins.",
    how: "Five rounds. Write the house total correct."
  },
  impostor: {
    blurb: "One word is a lie. Find the mouth that doesn't match.",
    about: "Most players share a secret word. One or two impostors get a cousin word, or nothing at all. Clues around the circle, then the vote. Eight to ten play; everyone else is the chorus. The winning side's houses take the points.",
    how: "Find the impostor. Award the winning houses."
  },
  pictionary: {
    blurb: "Sixty seconds. No letters. Draw like the cup depends on it.",
    about: "One drawer, sixty seconds, no talking and no alphabet soup. Elders may describe out loud if the pen feels rude. Rotate the artist. Most guessed wins.",
    how: "Sixty seconds a drawing. Write how many guessed."
  },
  sponge: {
    blurb: "Pass the soaked sponge. Squeeze glory into the bucket.",
    about: "Dunk a sponge, pass it hand to hand, and wring whatever survived into the finish bucket. Elders can sit and receive; younger arms do the running. Agree a fill score from 0 to 10. Wettest bucket wins.",
    how: "Score the fill 0 to 10. Highest wins."
  },
  limbo: {
    blurb: "Bar starts high. Lean back. Stop while it is still funny.",
    about: "A broom or pool noodle, held level. Start high so Elders and anyone who wants an easy go can pass. Lower it only while people are laughing. Having a go counts. Agree a house score out of 10. Stop if anyone is uncomfortable.",
    how: "Optional limbo. Elders score the house out of 10."
  },
  tug: {
    blurb: "Best of three. Three on the rope. Stop the second it strains.",
    about: "Rope or rolled towel, best of three, max three holders. Someone may sit as the anchor. Match people by size, not pride. Write rounds won. Stop immediately if it feels like a strain.",
    how: "Best of three. Write rounds won."
  },
  "green-light": {
    blurb: "Thumb up only on a true green. Fake colours are traps.",
    about: "Everyone stays seated. The caller says green light, red light, and sometimes a sneaky other colour. Thumb up only on a real green. Late thumbs miss. Five rounds of thirty seconds. Most correct wins.",
    how: "Five seated rounds. Write total correct thumbs."
  },
  "spoon-snap": {
    blurb: "Decoy words. One real word. First hand on the spoon.",
    about: "One spoon in the middle, two players facing off. Most called words are decoys. When the agreed word lands, first hand on the spoon takes the round. Pair similar ages — Thatha never faces Mahi. Most rounds wins.",
    how: "Write rounds won. Pair similar ages."
  },
  "stop-on-ten": {
    blurb: "Eyes shut. Count to ten in your head. Closest wins.",
    about: "Quiet game. Eyes closed, someone says go, you say stop when you believe ten seconds have passed. The phone tells the truth. Each house sends its closest guess. Smallest miss wins.",
    how: "Write seconds off 10. Lowest miss wins."
  },
  "slow-race": {
    blurb: "Last one home wins. Feet keep moving. No statue tricks.",
    about: "The last arrival wins, but feet must keep travelling. No freezing, no parking. About five metres, or three slow steps on the short line for Ma, Losh, and Thatha. Longest honest time wins.",
    how: "Time the last walker. Highest seconds wins."
  },
  "odd-one": {
    blurb: "Four words. One traitor. Ten seconds to name it.",
    about: "Call four cousins — mango, banana, hammer, litchi — and the house has ten seconds to confer and point at the traitor. No shouting over Ma. Eight rounds, one point a catch. Most odd-ones named wins.",
    how: "Eight rounds. Write how many the house got."
  },
  "count-jar": {
    blurb: "Guess the jar. Closest number takes the glory.",
    about: "Fill a jar with sweets, shells, or bottle tops. Hidden guesses, then the real count. The house score is how far its best guess sat from the truth. Off by 4 beats off by 20.",
    how: "Write the gap from the true count. Lowest wins."
  },
  "memory-tray": {
    blurb: "Ten objects. Twenty seconds. Then the tray vanishes.",
    about: "Spoon, key, shell, clip — about ten small things. Look for twenty seconds, cover the tray, name what you remember. Mahi can build the list with a partner. Most named wins.",
    how: "Write how many items the house named."
  },
  "the-route": {
    blurb: "Five silly steps, read once. Then do them in order.",
    about: "Touch the door, spin, clap twice, name a fruit, sit. The reader stays in the chair. One walker follows the list. A point for each step in the right place, max 5.",
    how: "Five steps. Write how many landed in order."
  },
  "silent-captain": {
    blurb: "One voice. Everyone else silent. Finish the job.",
    about: "Pick one mouth. That person directs a cup tower or a hands-free balloon pass. Nobody else speaks. Full marks if the job gets done and the house stays mute. Score out of 5.",
    how: "Score out of 5. Silence is half the game."
  },
  "who-goes": {
    blurb: "Twenty seconds to pick a champion. Sharing the go scores.",
    about: "The house has twenty seconds to choose who takes the next tiny challenge. A point if they manage it, another if they had not already had a turn. Don't send the same hero every time.",
    how: "Write the house points. Share the turns."
  },
  "know-your-people": {
    blurb: "Predict your own finishing order. Then prove you know them.",
    about: "Before a tiny task — stack three cups, walk to the gate — the captain writes the order they think teammates will finish. Run it. A point for every place they called right.",
    how: "Write how many places the captain predicted."
  },
  "the-briefing": {
    blurb: "Fifteen seconds with a sketch. Describe it. Someone redraws.",
    about: "Six shapes are enough: house, sun, zigzag. One player studies the paper, hands it back, and talks. A teammate redraws from the briefing. A point for every shape that lands roughly home.",
    how: "Write how many shapes landed."
  },
  "wrong-hand": {
    blurb: "Draw a star with the wrong hand. Charm beats geometry.",
    about: "Right-handers use the left, and the other way round. Everybody is bad at this, and that is the joke. Other houses' Elders judge charm, not a perfect star. Score out of 10.",
    how: "Elders score the stars out of 10."
  },
  "name-five": {
    blurb: "Five things. Twenty seconds. Answer from the chair.",
    about: "Five green things you can see. Five Christmas foods. Five sounds outside. One mouth, twenty seconds, rotate so the same voice doesn't hog it. Count good answers.",
    how: "Write how many good answers landed."
  },
  "sound-map": {
    blurb: "Twenty seconds of quiet. Then list every true sound.",
    about: "The house goes still and listens. Bird, fridge, road, someone in the kitchen. Only count sounds that were really there. Most true sounds wins.",
    how: "Write how many real sounds the house caught."
  },
  "house-minute": {
    blurb: "Volunteer only. Thirty seconds of something only you can do.",
    about: "Nobody is pushed on stage. A recipe step, a chorus, a knot, four lines of a story. Elders judge delight, not polish. Score out of 10. Watching is allowed.",
    how: "Volunteer turn. Elders score out of 10."
  },
  "keep-up": {
    blurb: "One balloon. Don't let it kiss the floor. Count the taps.",
    about: "The house keeps one balloon alive. A tap is a touch that sends it back up. Sitting and reaching counts. Three rounds, add the taps. Highest total wins.",
    how: "Three rounds. Write total taps."
  },
  "bottle-flip": {
    blurb: "Ten flips. A bottle that stays standing is a point.",
    about: "Share ten flips of a part-filled bottle and cheer the ugly ones anyway. Only a landing that stays upright scores — a heroic bounce is just noise. Sitting flips count. Most landings wins.",
    how: "Ten flips. Write how many stayed up."
  },
  "paper-plane": {
    blurb: "Fold it. Throw it. Furthest first touch wins.",
    about: "Each house folds one plane like the cup depends on the crease, then gets three throws from the line. Measure the best flight heel to toe to first touchdown. A nosedive off the veranda does not get a recount. Most steps wins.",
    how: "Best of three throws, in steps."
  },
  "coin-slide": {
    blurb: "Slide coins down the table. The bowl is the goal.",
    about: "Park a bowl at the far edge and give every player three slides, no second thoughts after the coin leaves the fingers. A coin that stays in the bowl is a point; a coin that tours the floor is a story. Most coins in wins.",
    how: "Three slides each. Write coins that stayed in."
  },
  "sandal-toss": {
    blurb: "One sandal. Three throws. Furthest landing wins.",
    about: "Stand still, pick a sandal with character, and send it flying — three throws, best landing measured in steps. Elders can throw from a chair without losing honour. Furthest honest landing wins.",
    how: "Best throw, in steps."
  },
  "orange-pass": {
    blurb: "Chin to chin. No hands. Fastest house wins.",
    about: "Pass an orange down the line using only chins. Drop it and that pass starts again. A seated player may receive with hands and pass on. Fastest house wins.",
    how: "Time the house. Lowest seconds wins."
  },
  "mini-putt": {
    blurb: "Cup on its side. Fewest taps into the hole.",
    about: "Lay a cup on its side and putt a ball, lime, or rolled sock from a chalk mark. Every tap counts, including the panicked ones. Add the whole house. Lowest total wins, and bragging is optional.",
    how: "Write total taps. Lowest wins."
  },
  "hot-potato": {
    blurb: "Pass it. The hum stops. Don't be holding the potato.",
    about: "A potato, sock, or spoon travels while someone hums. When the hum dies, the holder sits that round. Five stops. Count rounds the house still had people in.",
    how: "Five stops. Write rounds survived."
  },
  statues: {
    blurb: "Dance. Music cuts. Freeze. Elders pick the statue.",
    about: "Put a song on, dance like the neighbours are watching, then kill the music with no warning. Freeze mid-move — Ma, Losh, and Thatha can judge from their chairs. Four rounds, then Elders rank the four houses. Best statues take the cup.",
    how: "Four freeze rounds. Elders rank the houses."
  },
  "blind-taste": {
    blurb: "Eyes closed. Three bites. Name the Christmas plate.",
    about: "Eyes shut, three small bites or sips from this kitchen, no peeking at the spoon. The house confers in whispers and names each one. Most correct, out of 3, wins — confident wrong answers still lose.",
    how: "Three tastes. Write how many named."
  },
  categories: {
    blurb: "One category. One minute. No repeats.",
    about: "Call a category the room can actually play: things on this veranda, Christmas foods, places this family has driven. Anyone can answer from a chair, no repeats, one minute on the clock. Count good answers. Highest pile wins.",
    how: "One minute. Write how many answers."
  },
  "who-am-i": {
    blurb: "Yes or no questions. Name the person before the minute dies.",
    about: "One player thinks of someone this family actually knows. Yes or no only, one minute, no speeches disguised as questions. Five turns, rotate the secret. Most named wins.",
    how: "Five turns. Write how many named."
  },
  "crab-walk": {
    blurb: "Belly to the sky. Fastest crab home wins.",
    about: "Hands and feet, belly up, short course. Ma, Losh, and Thatha can crab three steps or clap the house in. Mahi walks with a partner. Sit down mid-course and that runner restarts. Fastest house wins.",
    how: "Time the last crab. Lowest seconds wins."
  },
  "flip-flop-relay": {
    blurb: "One pair of slops. Down the line and back.",
    about: "First runner wears the flip-flops to the marker and home, then hands them on. Bare feet between turns. Elders use a shorter marker. Fastest house wins.",
    how: "Time the relay. Lowest seconds wins."
  },
  "noodle-joust": {
    blurb: "Pool noodles. Shoulder taps only. Best of three.",
    about: "Two players, one noodle each, soft shoulder taps only — no faces, no wild cinema swings. Sitting jousts count, and similar reach gets paired so Thatha is not fencing Mahi. Best of three. Most rounds won.",
    how: "Best of three. Write rounds won."
  },
  "lime-roll": {
    blurb: "Roll the lime with a cup. Hands off. Fastest clean run.",
    about: "Guide a lime with a cup or spoon and keep your hands off the fruit. If it escapes, that runner starts the path again. Elders roll a shorter line along a table. Fastest clean house wins.",
    how: "Time the house. Lowest seconds wins."
  },
  "towel-tail": {
    blurb: "Towel in the waistband. Steal tails. Keep yours.",
    about: "On go, pull other tails and guard your own. Lose the towel and you sit that round. Three rounds of forty seconds. Count tails still tucked at the whistle.",
    how: "Three rounds. Write tails still tucked."
  },
  "bucket-line": {
    blurb: "Pass the water. Count what actually arrives.",
    about: "Full bucket at the start, empty one at the end, a cup each. No walking the cup down yourself. Elders can sit in the line. Two minutes. Most full cups at the finish wins.",
    how: "Two minutes. Write cups that arrived."
  },
  hopscotch: {
    blurb: "Chalk the squares. A clean hop is a point.",
    about: "Chalk the squares and give every player two tries. A foot on the line kills that run. Elders may walk the squares, and Mahi can hop with a hand held. Most clean runs wins.",
    how: "Write clean runs."
  },
  "shadow-freeze": {
    blurb: "Sneak while their back is turned. Freeze when they look.",
    about: "A caller turns without warning. Anyone still moving is caught and sits that round. Four rounds. Count how many of your house were caught. Fewest catches wins.",
    how: "Four rounds. Write catches. Lowest wins."
  },
  "cup-carry": {
    blurb: "Full cup. Walk it there and back. Dry and fast.",
    about: "Fill a cup, walk it to the mark and home, walking only — no heroic jogging. Spill more than a sip and that runner refills and restarts. Elders use a nearer chair. Fastest dry house wins.",
    how: "Time the carry. Lowest seconds wins."
  },
  "pillow-hop": {
    blurb: "Pillow between the knees. Hop. Don't run it in your hands.",
    about: "Pin a pillow between the knees and hop to the marker and back. Drop it, pick it up, carry on — carrying it in your hands does not count. Elders squeeze the pillow and walk. Fastest house wins.",
    how: "Time the last hopper. Lowest seconds wins."
  },
  "three-legs": {
    blurb: "Two ankles, one scarf, one ridiculous walk.",
    about: "Tie two ankles with a scarf, pair similar heights, and walk to the marker and back like a very determined crab. Fall, stand, continue. Elders take a shorter line. Fastest pair home wins.",
    how: "Time the pair. Lowest seconds wins."
  },
  "spatula-race": {
    blurb: "Flip a paper pancake. Catch it on the spatula.",
    about: "Flip a paper pancake with a spatula or fish slice, three tries each. A catch that stays on the blade counts; a pancake on the tiles is breakfast for the floor. Sitting is fine. Most catches wins.",
    how: "Three flips each. Write how many landed."
  },
  "balloon-stomp": {
    blurb: "Balloon on the ankle. Pop theirs. Guard yours.",
    about: "Tie a balloon to every ankle with wool and give the yard sixty seconds of polite chaos. Pop theirs, guard yours, no tackling. At the whistle, count balloons still alive. Most left wins.",
    how: "Sixty seconds. Write balloons left."
  },
  "ring-toss": {
    blurb: "Three rings. Bottle target. Each ringer is a point.",
    about: "Stand a bottle or cone a few steps off and give each player three rings — tape loops work if the rings vanished. Elders stand closer. Each ringer is a point. Most rings on wins.",
    how: "Three throws each. Write rings on."
  },
  "straight-face": {
    blurb: "Make them laugh. First smile loses.",
    about: "Faces, noises, fond impressions, no touching and no cheap shots. First real smile loses the round. Best of three, and Elders can play seated. Most rounds won.",
    how: "Write rounds won."
  },
  "accent-duel": {
    blurb: "Shopping list, ridiculous voice, Elders score the commitment.",
    about: "One volunteer reads bread, mango, ice, matches as a newsreader, pirate, sleepy uncle, or commentator. Accuracy is optional. Commitment is not. Score out of 10.",
    how: "Elders score the voice out of 10."
  },
  "two-truths": {
    blurb: "Two true stories, one lie. Spot it.",
    about: "Each house tells three short stories — two that happened, one that absolutely did not. Other houses confer and point at the lie. A correct spot scores. Most lies spotted wins.",
    how: "Write how many lies your house spotted."
  },
  "song-snap": {
    blurb: "Hum four notes. First house to name the song.",
    about: "Hum four notes, no words, and let the houses shout the title. First correct shout scores. Ten snippets; Elders can ask for a second hum. Most firsts wins.",
    how: "Ten snippets. Write how many named first."
  },
  "whisper-chain": {
    blurb: "Whisper it down the line. See what survives.",
    about: "Whisper a short sentence down the line and let the last player say what arrived. A point for each important word that lived, max 5. Play twice and add. Most surviving words wins.",
    how: "Two sentences. Write words that survived."
  },
  "one-word-story": {
    blurb: "One word each. The story still has to make sense.",
    about: "Start with Once and go round the circle, one word each, no speeches and no skipping your turn. Two laps, then Elders score whether the tale made sense and made them smile. Highest story score wins.",
    how: "Elders score the story out of 10."
  },
  "impression-hour": {
    blurb: "Fond impression of someone here. The room guesses who.",
    about: "Volunteer only: a walk, a laugh, a catchphrase, kind only. Other houses guess who it is, then Elders score likeness and kindness out of 10. Best fond impression wins.",
    how: "Elders score out of 10."
  },
  "kind-roast": {
    blurb: "Thirty seconds of affectionate teasing. No cheap shots.",
    about: "One volunteer roasts their own house for thirty seconds: fond, specific, funny. No looks, no old hurts, no punching down. Elders score laughs and kindness out of 10.",
    how: "Elders score out of 10."
  },
  "finish-line": {
    blurb: "Hear half a sentence. Finish it before ten seconds.",
    about: "Holiday starters only. The caller gives half a line and the house has ten seconds to finish it in a way that lands as funny or true. Eight starts. Most accepted finishes wins.",
    how: "Eight starts. Write accepted finishes."
  },
  "news-desk": {
    blurb: "The ice finished. Report it like breaking news.",
    about: "Take one tiny household event — the ice finished, the dog stole a roll — and give it one minute as breaking news, reporter plus witness. Elders score the drama out of 10. Biggest broadcast wins.",
    how: "Elders score the broadcast out of 10."
  },
  "emoji-guess": {
    blurb: "Three emoji. No letters. Name the film, food, or place.",
    about: "Show three emoji, no letters, and let the house name the film, food, or place. Sixty seconds, as many as they can, rotate who sets the puzzle. Most guessed wins.",
    how: "Write how many the house guessed."
  },
  "debate-club": {
    blurb: "Defend a ridiculous motion for forty seconds.",
    about: "Breakfast should be dessert. Sandals are formal wear. One speaker, forty seconds, one team cheer allowed, then sit down. Elders score the argument out of 10. Best case wins.",
    how: "Elders score out of 10."
  },
  "rhyme-race": {
    blurb: "A word is called. Rhyme until the twenty seconds die.",
    about: "Call sea, cake, or star and let the house rhyme until twenty seconds die. No repeats, no invented words, anyone can shout from a chair. Four words, add the rhymes. Highest total wins.",
    how: "Four words. Write total rhymes."
  },
  "alphabet-sprint": {
    blurb: "One letter each, in order, as fast as the house can.",
    about: "Go round the house, one letter each, A to Z, as fast as the circle can stay honest. A wrong letter restarts the lap. Elders may keep the alphabet in front of them. Fastest clean lap wins.",
    how: "Time a clean lap. Lowest seconds wins."
  },
  "i-spy": {
    blurb: "I spy. First correct guess scores.",
    about: "Spy something everyone can see from their seat, colour or first letter only. Eight spies, rotate who spies, first correct guess scores. Most guessed wins.",
    how: "Eight spies. Write how many guessed."
  },
  "clap-pattern": {
    blurb: "Watch the claps. Copy them back clean.",
    about: "Start with three claps and grow the pattern. The house watches, then copies it back clean — a messy almost does not score. Stop after two misses. Most patterns copied wins.",
    how: "Write how many clean copies."
  },
  "riddle-round": {
    blurb: "Six short riddles. Confer, then answer.",
    about: "Read six short riddles, twenty seconds each, and let the house confer before one mouth answers. Elders can ask for a second read. Most solved, out of 6, wins.",
    how: "Write how many solved."
  },
  "estimate-it": {
    blurb: "Guess a length, a count, or a time. Closest wins.",
    about: "Pick a real measure: steps across the veranda, sweets in a bowl, a kitchen timer. One guess from the house, then measure. Smallest gap wins, and confident nonsense still loses.",
    how: "Write how far off. Lowest wins."
  },
  "spot-change": {
    blurb: "Look. Look away. Find what moved.",
    about: "Lay out eight things, give the house fifteen seconds, then make three sneaky changes while they look away. Thirty seconds to name them. Most found, out of 3, wins.",
    how: "Write how many changes found."
  },
  "map-house": {
    blurb: "Draw this house from memory. Score the rooms that land.",
    about: "No walking tour. Draw this house from memory — kitchen, veranda, rooms you actually use. A room in roughly the right place scores, cap at 8. Best map wins.",
    how: "Write rooms in the right place, max 8."
  },
  "hum-that": {
    blurb: "One hum. No words. Name the tune.",
    about: "One hum, no words: carols, ads, family songs. Twenty seconds, six tunes, rotate the hummer so the same voice does not hog it. Most named wins.",
    how: "Six tunes. Write how many named."
  },
  "code-word": {
    blurb: "Letters shuffled. Unscramble the family word.",
    about: "Write a scrambled family word — mango as gomna, Christmas as ssamtirhc — and give the house twenty seconds. Eight words. Most cracked wins.",
    how: "Eight scrambles. Write how many solved."
  },
  "captain-says": {
    blurb: "Move only when you hear Captain says.",
    about: "Move only when the caller starts with Captain says. A sneaky jump without those words sits you down. Elders can play seated, hands only. After two minutes, most still in wins.",
    how: "Write how many of your house stayed in."
  },
  minefield: {
    blurb: "Blindfold on. Words only. Cross the cup mines.",
    about: "Blindfold the walker, scatter cup mines, and guide with words only: left, stop, small step. No touching. Elders may walk unblindfolded if they prefer, still guided. Most clean crossings wins.",
    how: "Write clean crossings."
  },
  "blind-builder": {
    blurb: "Blindfold builder. The house talks the tower up.",
    about: "Blindfold the builder. Only they touch the cups; the house talks the tower up for sixty seconds. Count the tallest tower still standing. Highest stack wins.",
    how: "Write tower height in cups."
  },
  "human-bridge": {
    blurb: "Get the ball across. No throwing. Bodies and one cup.",
    about: "Get the ball across using arms, laps, and a line of held cups — no throwing. Elders can be the finish, sitting with the cup. Fastest house wins.",
    how: "Time the crossing. Lowest seconds wins."
  },
  "follow-hands": {
    blurb: "Leader moves. House copies, one beat later.",
    about: "The leader moves, the house copies one beat later: four moves, then six, then eight. Seated is the whole game. Most clean sequences wins.",
    how: "Write clean sequences copied."
  },
  "quiet-line": {
    blurb: "Line up by birthday. No talking.",
    about: "Line up by birthday, month and day only, no talking. Pointing is allowed, phones are not. Captain checks the order. Fastest correct silent line wins.",
    how: "Time the silent line. Lowest seconds wins."
  },
  conductor: {
    blurb: "Conduct a twenty-second kitchen orchestra.",
    about: "Hand a captain spoons, cups, and hands, then twenty seconds to start, stop, and point for solos. Elders score the music and the following out of 10. Tightest kitchen orchestra wins.",
    how: "Elders score out of 10."
  },
  "rescue-plan": {
    blurb: "Pudding on the roof. Plan the rescue. Present it.",
    about: "The pudding is on the roof. One minute to plan the rescue, thirty seconds to present it like the family depends on dessert. Elders score the plan out of 10.",
    how: "Elders score out of 10."
  },
  "ten-dance": {
    blurb: "Ten seconds of dancing. Elders score the joy.",
    about: "Volunteer or spin a name, then ten seconds of dancing. Sitting dances count: shoulders, hands, a safe chair spin. Elders score joy, not skill, out of 10.",
    how: "Elders score out of 10."
  },
  "postcard-poem": {
    blurb: "Four lines about this house. Read them out.",
    about: "Three minutes, anyone can scribe, four lines about this house. Read them out. Elders score the picture it paints out of 10. Best postcard wins.",
    how: "Elders score out of 10."
  },
  "whistle-tune": {
    blurb: "Whistle or hum. Your house names the tune.",
    about: "Whistle or hum, no words and no clapped hints. Twenty seconds, five tunes, your own house names them. Most named wins.",
    how: "Five tunes. Write how many named."
  },
  "portrait-dash": {
    blurb: "Thirty seconds. Draw a teammate. No letters.",
    about: "Thirty seconds, draw a teammate, no letters and no labels. Other houses guess who it is, then Elders score the likeness generously out of 10.",
    how: "Elders score out of 10."
  },
  "fold-off": {
    blurb: "Two serviettes. Two minutes. Fold something with a name.",
    about: "Two serviettes, two minutes, fold something with a name: boat, hat, bird, anything the house can defend. Elders score the fold out of 10. Best named fold wins.",
    how: "Elders score out of 10."
  },
  "family-walk": {
    blurb: "Walk like someone in this family. Kind only.",
    about: "Walk like someone in this family — busy cook, sleepy uncle, child on a mission — kind only. Other houses guess. Most walks the room named wins.",
    how: "Write how many walks were guessed."
  },
  "hum-hero": {
    blurb: "Hum a hero entrance. Elders score the drama.",
    about: "Ten seconds to hum a hero entrance, known theme or brand new, no lyrics required. Elders score the drama out of 10. Biggest entrance wins.",
    how: "Elders score out of 10."
  },
  "kitchen-band": {
    blurb: "Pots, cups, spoons. Play a chorus the house might know.",
    about: "One minute to practise on pots, cups, and spoons, then twenty seconds to play a chorus the house might actually know. No phones, no lyrics unless they sneak in. Elders score tune and togetherness out of 10.",
    how: "Elders score out of 10."
  }
};


function game(partial) {
  return { entry: "rank", higher: true, tags: [], ...partial, ...(play[partial.id] || {}) };
}

const builtInGames = [
  game({
    id: "elder-freeze",
    name: "Elder Freeze!",
    group: "Yard",
    pick: true,
    unit: "Last standing",
    tags: ["afternoon", "evening", "indoor", "outdoor", "physical", "silly", "chaos", "all-ages", "no-props", "family", "elders", "active"],
    blurb: "An Elder shouts FREEZE. The whole house locks mid-pose.",
    how: "Elder calls FREEZE at any moment. Hold the pose. Last still, or best pose, wins."
  }),
  game({
    id: "sock-toss",
    name: "Sock toss",
    group: "Yard",
    unit: "Socks in",
    tags: ["afternoon", "outdoor", "physical", "all-ages", "team", "quick"],
    blurb: "Ten throws. Each sock in the bucket counts as 1.",
    how: "Ten throws per team. Elders step closer. Mahi gets a wider bucket. Write the number that went in. Higher wins."
  }),
  game({
    id: "parade",
    name: "Parade and cheer",
    group: "Talk",
    entry: "points",
    unit: "Cup points",
    tags: ["morning", "afternoon", "outdoor", "creative", "all-ages", "team"],
    blurb: "Colours on. A fifteen-second cheer. Judges give 4, 3, 2 and 1.",
    how: "Each team walks in wearing its colour and does one short cheer. Type the cup points you are giving them. 4 is first."
  }),
  game({
    id: "trivia",
    name: "Trivia",
    group: "Talk",
    unit: "Correct",
    tags: ["evening", "indoor", "chill", "all-ages", "team"],
    blurb: "Ten questions. Elders captain. Most right wins.",
    how: "Caribbean, Christmas, and this family. Teams confer. Write how many they got right, out of 10."
  }),
  game({
    id: "egg-spoon",
    name: "Egg and spoon",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "silly", "all-ages", "team"],
    blurb: "Fastest team. A drop restarts that person's leg only.",
    how: "Short course. Ma, Losh and Thatha walk a shorter leg. Mahi goes with a partner. Write the team's time in seconds. Lower is better."
  }),
  game({
    id: "balloons",
    name: "Water balloons",
    group: "Yard",
    pick: true,
    unit: "Steps apart",
    tags: ["afternoon", "outdoor", "physical", "silly", "1v1"],
    blurb: "Pairs toss and step back. Last whole balloon wins.",
    how: "Seated tossing counts. Match pairs loosely by size, not by age. Write how many steps apart the last catch was."
  }),
  game({
    id: "beanbag",
    name: "Beanbag",
    group: "Yard",
    unit: "Points",
    tags: ["afternoon", "outdoor", "physical", "all-ages", "team"],
    blurb: "Three throws. Zones can be worth 1, 3 and 5.",
    how: "Younger players stand further back. Write the team's total."
  }),
  game({
    id: "cup-stack",
    name: "Cup stack",
    group: "Yard",
    pick: true,
    unit: "Stacks won",
    tags: ["afternoon", "indoor", "quick", "1v1", "team"],
    blurb: "Sixty seconds. Two people a round. Seated is fine.",
    how: "Build a pyramid and unstack it before the minute ends. That is one stack. Rotate who plays. Write how many stacks the team finished."
  }),
  game({
    id: "charades",
    name: "Charades",
    group: "Talk",
    pick: true,
    unit: "Guessed",
    tags: ["evening", "indoor", "creative", "silly", "all-ages", "team", "no-props"],
    blurb: "Family prompts. Most guessed.",
    how: "Christmas, the estate, and inside jokes. Rotate actors. Write how many the team got."
  }),
  game({
    id: "thirty",
    name: "30 Seconds",
    group: "Talk",
    pick: true,
    unit: "Correct",
    tags: ["evening", "indoor", "team", "all-ages"],
    blurb: "Family deck. Five rounds.",
    how: "This house, the food, the drive, Christmas with Ma. Five rounds. Write the team's total correct."
  }),
  game({
    id: "impostor",
    name: "Impostor",
    group: "Talk",
    entry: "points",
    pick: true,
    unit: "Cup points",
    tags: ["late-night", "indoor", "team", "chaos"],
    blurb: "Pass the phone. The winning side's teams get the points you type.",
    how: "Eight to ten play. Everyone else is the chorus. A round can knock you out of the round only. Type cup points for each team you want to reward."
  }),
  game({
    id: "pictionary",
    name: "Pictionary",
    group: "Talk",
    pick: true,
    unit: "Guessed",
    tags: ["evening", "indoor", "creative", "all-ages", "team"],
    blurb: "One drawer, sixty seconds. Elders may describe instead of draw.",
    how: "Rotate the drawer. Write how many the team guessed."
  }),
  game({
    id: "sponge",
    name: "Sponge and bucket",
    group: "Yard",
    unit: "Fill score",
    tags: ["afternoon", "outdoor", "physical", "silly", "team"],
    blurb: "Pass a soaked sponge. Most water in the bucket.",
    how: "Elders can sit and receive. Younger players carry. Agree a fill score, 0 to 10, and write it."
  }),
  game({
    id: "limbo",
    name: "Limbo",
    group: "Yard",
    pick: true,
    unit: "Score",
    tags: ["afternoon", "outdoor", "physical", "silly", "all-ages"],
    blurb: "Optional. The bar starts high.",
    how: "Points for having a go matter as much as winning. Agree a team score out of 10."
  }),
  game({
    id: "tug",
    name: "Tug of war",
    group: "Yard",
    pick: true,
    unit: "Rounds won",
    tags: ["afternoon", "outdoor", "physical", "team"],
    blurb: "Optional. Stop if it feels wrong.",
    how: "Best of three. Max three on the rope. A seated anchor is allowed. Match people by size. Write rounds won."
  }),
  game({
    id: "green-light",
    name: "Green light",
    group: "Mind",
    unit: "Correct",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "quick"],
    blurb: "Thumbs up only when the call is green.",
    how: "Thirty seconds a round, five rounds. Seated. Write the team's total correct."
  }),
  game({
    id: "spoon-snap",
    name: "Spoon snap",
    group: "Mind",
    pick: true,
    unit: "Rounds won",
    tags: ["afternoon", "indoor", "1v1", "quick", "silly"],
    blurb: "First hand on the spoon. Pair similar ages.",
    how: "A word is called. First hand on the spoon takes the round. Thatha is not across from Mahi. Write rounds won."
  }),
  game({
    id: "stop-on-ten",
    name: "Stop on ten",
    group: "Mind",
    higher: false,
    pick: true,
    unit: "Seconds off",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "quick"],
    blurb: "Eyes closed. Say stop at ten seconds.",
    how: "Each team enters their best attempt, as how many seconds they were off 10. Lower is better."
  }),
  game({
    id: "slow-race",
    name: "Slow race",
    group: "Yard",
    pick: true,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "silly", "physical", "all-ages"],
    blurb: "Last to arrive wins. Feet must keep moving.",
    how: "Five metres, or three steps on the short line. Write the time. Higher is better."
  }),
  game({
    id: "odd-one",
    name: "Odd one out",
    group: "Mind",
    unit: "Correct",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "quick", "team"],
    blurb: "Four words. Ten seconds to confer.",
    how: "Eight rounds. Write how many the team got."
  }),
  game({
    id: "count-jar",
    name: "Count the jar",
    group: "Mind",
    higher: false,
    pick: true,
    unit: "Sweets off",
    tags: ["afternoon", "indoor", "chill", "all-ages", "team"],
    blurb: "One written guess each. Closest scores.",
    how: "After you count the jar, write how far the team's best guess was. Lower is better."
  }),
  game({
    id: "memory-tray",
    name: "Memory tray",
    group: "Mind",
    unit: "Items named",
    tags: ["morning", "indoor", "chill", "all-ages", "team"],
    blurb: "Ten things. Twenty seconds of looking.",
    how: "Cover the tray. Mahi can share a list with a partner. Write how many the team named."
  }),
  game({
    id: "the-route",
    name: "The route",
    group: "Mind",
    pick: true,
    unit: "Steps remembered",
    tags: ["morning", "indoor", "chill", "all-ages"],
    blurb: "Five silly steps, read once.",
    how: "One player walks them in order. The reader can stay in the chair. A point per step, max 5."
  }),
  game({
    id: "silent-captain",
    name: "Silent captain",
    group: "Lead",
    pick: true,
    unit: "Score",
    tags: ["afternoon", "indoor", "team"],
    blurb: "One voice directs the team.",
    how: "Build a cup tower or pass a balloon. Score out of 5. Full marks if it gets done and nobody else speaks."
  }),
  game({
    id: "who-goes",
    name: "Who goes",
    group: "Lead",
    pick: true,
    unit: "Points",
    tags: ["afternoon", "team", "quick", "all-ages"],
    blurb: "Twenty seconds to pick the person.",
    how: "A point for the result of the little challenge, and a point if that person had not had a turn yet."
  }),
  game({
    id: "know-your-people",
    name: "Know your people",
    group: "Lead",
    unit: "Places right",
    tags: ["afternoon", "team", "chill", "all-ages"],
    blurb: "Predict your own team's order before they start.",
    how: "The captain writes the finishing order, then you run the tiny task. A point per place they got right."
  }),
  game({
    id: "the-briefing",
    name: "The briefing",
    group: "Lead",
    pick: true,
    unit: "Shapes landed",
    tags: ["evening", "indoor", "creative", "team"],
    blurb: "Fifteen seconds with a sketch, then describe it.",
    how: "A teammate redraws six shapes. A point per shape that lands."
  }),
  game({
    id: "wrong-hand",
    name: "Wrong-hand star",
    group: "Person",
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "silly", "all-ages"],
    blurb: "Draw a star with the other hand.",
    how: "Everyone is bad at this. The other teams' elders judge. Write a score out of 10."
  }),
  game({
    id: "name-five",
    name: "Name five",
    group: "Person",
    pick: true,
    unit: "Good answers",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "quick"],
    blurb: "One person, one category, twenty seconds.",
    how: "Something they can see from the chair. Rotate who answers. Write the count."
  }),
  game({
    id: "sound-map",
    name: "Sound map",
    group: "Person",
    unit: "Sounds",
    tags: ["morning", "chill", "all-ages", "no-props", "indoor"],
    blurb: "Twenty seconds of quiet. List every sound.",
    how: "Birds, the fridge, the road. Write how many true sounds the team caught."
  }),
  game({
    id: "house-minute",
    name: "House minute",
    group: "Person",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "creative", "all-ages", "indoor"],
    blurb: "Volunteer only. Thirty seconds of something only they can do.",
    how: "A recipe step, a chorus, a knot, four lines of a story. Elders judge the delight. Score out of 10."
  }),
  game({
    id: "keep-up",
    name: "Balloon keep-up",
    group: "Yard",
    unit: "Taps",
    tags: ["afternoon", "outdoor", "physical", "team", "silly"],
    blurb: "Three rounds. Add the taps.",
    how: "Keep one balloon off the floor. A sitting reach counts. Write the total taps."
  }),
  game({
    id: "bottle-flip",
    name: "Bottle flip",
    group: "Yard",
    pick: true,
    unit: "Landed",
    tags: ["afternoon", "indoor", "silly", "quick", "1v1"],
    blurb: "Ten flips. A bottle that stays up counts.",
    how: "A partly filled bottle. Share the ten flips. Write how many landed."
  }),
  game({
    id: "paper-plane",
    name: "Paper plane",
    group: "Yard",
    pick: true,
    unit: "Steps",
    tags: ["afternoon", "outdoor", "creative", "all-ages"],
    blurb: "Three throws. Best flight, in steps.",
    how: "One plane. Measure the best throw heel to toe. Write the steps."
  }),
  game({
    id: "coin-slide",
    name: "Coin slide",
    group: "Yard",
    unit: "Coins in",
    tags: ["evening", "indoor", "chill", "all-ages", "quick"],
    blurb: "Slide coins into a bowl.",
    how: "Three slides each. Write how many stayed in the bowl."
  }),
  game({
    id: "sandal-toss",
    name: "Sandal toss",
    group: "Yard",
    pick: true,
    unit: "Steps",
    tags: ["afternoon", "outdoor", "silly", "physical"],
    blurb: "Three throws. Furthest landing.",
    how: "One sandal. Measure the best throw in steps."
  }),
  game({
    id: "orange-pass",
    name: "Orange pass",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "silly", "physical", "team"],
    blurb: "Chin to chin. Fastest team.",
    how: "No hands, except a seated pass. Write the time in seconds. Lower is better."
  }),
  game({
    id: "mini-putt",
    name: "Mini putt",
    group: "Yard",
    higher: false,
    unit: "Taps",
    tags: ["afternoon", "indoor", "chill", "all-ages"],
    blurb: "A cup on its side. As few taps as you can.",
    how: "Add every tap. Write the total. Lower is better."
  }),
  game({
    id: "hot-potato",
    name: "Hot potato",
    group: "Talk",
    unit: "Rounds",
    tags: ["evening", "indoor", "silly", "all-ages", "team"],
    blurb: "Pass until the humming stops.",
    how: "Five stops. Write how many rounds the team still had people in."
  }),
  game({
    id: "statues",
    name: "Statues",
    group: "Talk",
    entry: "points",
    unit: "Cup points",
    tags: ["late-night", "indoor", "silly", "physical", "all-ages", "team"],
    blurb: "Dance, then freeze. Four rounds.",
    how: "Elders can judge from a chair. Type the cup points. 4 is first."
  }),
  game({
    id: "blind-taste",
    name: "Blind taste",
    group: "Mind",
    pick: true,
    unit: "Correct",
    tags: ["evening", "indoor", "chill", "all-ages", "team"],
    blurb: "Three bites, eyes closed.",
    how: "Food from this house. Write how many the team named, out of 3."
  }),
  game({
    id: "categories",
    name: "Categories",
    group: "Mind",
    unit: "Answers",
    tags: ["evening", "indoor", "chill", "all-ages", "no-props", "team"],
    blurb: "One category. One minute.",
    how: "No repeats. Write how many good answers the team gave."
  }),
  game({
    id: "who-am-i",
    name: "Who am I",
    group: "Mind",
    pick: true,
    unit: "Named",
    tags: ["evening", "indoor", "chill", "all-ages", "no-props", "team"],
    blurb: "Yes or no, then the name.",
    how: "Someone this family knows. Five turns. Write how many the team named."
  }),

  game({
    id: "crab-walk",
    name: "Crab walk",
    group: "Yard",
    pick: true,
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "silly", "team"],
    blurb: "Hands and feet, belly to the sky. Fastest team.",
    about: "Everyone crab-walks the short course, belly up, hands and feet on the ground. Ma, Losh, and Thatha can crab-walk three steps, or sit and clap the team in. Mahi goes with a partner beside them. If someone sits down mid-course they restart their own go. Time the last person home. Write the seconds. Lower is better.",
    how: "Short course. Seated clap-in is allowed for elders. Write the team's time. Lower wins."
  }),
  game({
    id: "flip-flop-relay",
    name: "Flip-flop relay",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "silly", "team", "quick"],
    blurb: "One pair of slops. Pass them down the line and back.",
    about: "Each team gets one pair of flip-flops. The first person puts them on, walks to the marker, walks back, and hands them to the next. Bare feet between turns. Elders walk a shorter marker. Time the team until the last person is back. Write the seconds. Lower is better.",
    how: "One pair of slops per team. Short marker for elders. Write seconds. Lower wins."
  }),
  game({
    id: "noodle-joust",
    name: "Noodle joust",
    group: "Yard",
    pick: true,
    unit: "Rounds won",
    tags: ["afternoon", "outdoor", "physical", "silly", "1v1"],
    blurb: "Pool noodles only. First to tap the other person's shoulder.",
    about: "Two people, one pool noodle each. Soft taps to the shoulder only. No faces, no swinging hard. Best of three. Sitting on a chair and jousting is allowed. Pair people of a similar reach. Write how many rounds the team won.",
    how: "Shoulder taps only. Seated is fine. Best of three. Write rounds won."
  }),
  game({
    id: "lime-roll",
    name: "Lime roll",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "all-ages", "team", "quick"],
    blurb: "Roll a lime with a cup or a spoon. Fastest clean run.",
    about: "Each person rolls a lime along a short path using only a plastic cup or a spoon. Hands may not touch the lime. If it escapes, that person starts their lime again. Elders roll a shorter path from a chair, pushing the lime along a table. Time the team. Write seconds. Lower is better.",
    how: "No hands on the lime. Table roll for elders. Write seconds. Lower wins."
  }),
  game({
    id: "towel-tail",
    name: "Towel tail",
    group: "Yard",
    unit: "Tails taken",
    tags: ["afternoon", "outdoor", "physical", "silly", "chaos", "team"],
    blurb: "Tuck a towel in your waistband. Steal the others.",
    about: "Each player tucks a towel or a scarf into the back of their waistband. On go, you try to pull other people's tails while keeping your own. When your tail is gone you sit out that round. Play three rounds of forty seconds. A team scores 1 for each tail still tucked at the whistle. Write the team's total.",
    how: "Three short rounds. Count tails still tucked. Write the total."
  }),
  game({
    id: "bucket-line",
    name: "Bucket line",
    group: "Yard",
    unit: "Cups poured",
    tags: ["afternoon", "outdoor", "physical", "team", "all-ages"],
    blurb: "Pass cups of water down the line. Count what arrives.",
    about: "A full bucket at the start, an empty one at the end, and a plastic cup each. Pass water cup to cup. No walking the cup down the line yourself. Elders can sit in the middle of the line. After two minutes, count how many full cups reached the end bucket. Write that number.",
    how: "Two minutes. Count cups that arrived. Write the number."
  }),
  game({
    id: "hopscotch",
    name: "Veranda hopscotch",
    group: "Yard",
    unit: "Clean runs",
    tags: ["morning", "afternoon", "outdoor", "physical", "all-ages", "quick"],
    blurb: "Chalk the squares. A clean hop is a point.",
    about: "Chalk a hopscotch, or tape squares on the veranda. Each person gets two tries. A clean run, no stepping on a line, counts as 1. Elders can walk the squares instead of hopping. Mahi can hop with a partner holding a hand. Write how many clean runs the team got.",
    how: "Two tries each. Walking counts for elders. Write clean runs."
  }),
  game({
    id: "shadow-freeze",
    name: "Shadow freeze",
    group: "Yard",
    unit: "Caught moving",
    higher: false,
    tags: ["afternoon", "outdoor", "physical", "silly", "all-ages", "no-props"],
    blurb: "Walk while the caller's back is turned. Freeze when they look.",
    about: "One caller from another team stands with their back to the yard, then turns without warning. Anyone still moving when they turn is caught and sits that round. Play four rounds. Count how many of your team were caught across all rounds. Write that number. Lower is better, because fewer catches wins.",
    how: "Four rounds. Write how many of your team were caught. Lower wins."
  }),
  game({
    id: "cup-carry",
    name: "Cup carry",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "team", "quick"],
    blurb: "Carry a full cup of water. Least spilled, then fastest.",
    about: "Each person carries a full plastic cup to a chair and back. Walking only. If more than a sip spills, they refill and restart their own go. Elders carry to a nearer chair. Time the team, then look at the cups. If two teams are close, the drier cups win. Write seconds. Lower is better.",
    how: "Walk a full cup there and back. Write seconds. Lower wins."
  }),
  game({
    id: "pillow-hop",
    name: "Pillow hop",
    group: "Yard",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "silly", "team"],
    blurb: "A pillow between the knees. Hop the course.",
    about: "Hold a cushion or a folded towel between the knees and hop to the marker and back. If it drops, pick it up and carry on. No running with it in your hands. Elders squeeze the pillow and walk. Time the last person home. Write seconds. Lower is better.",
    how: "Pillow stays between the knees. Elders may walk. Write seconds. Lower wins."
  }),
  game({
    id: "three-legs",
    name: "Three-legged",
    group: "Yard",
    pick: true,
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "silly", "team"],
    blurb: "Tie two ankles. Walk the course together.",
    about: "Pair up and tie a scarf loosely around the two inside ankles. Walk to the marker and back. If you fall, stand up and carry on. Pair people of a similar height. Elders can walk a shorter line, or one partner can sit while the other walks a scarf around a chair leg as a joke lap. Time the team. Write seconds. Lower is better.",
    how: "Loose scarf, short line for elders. Write seconds. Lower wins."
  }),
  game({
    id: "spatula-race",
    name: "Spatula race",
    group: "Yard",
    pick: true,
    unit: "Landed",
    tags: ["afternoon", "indoor", "silly", "physical", "quick"],
    blurb: "Kitchen-utensil olympics. Flip a pancake of paper.",
    about: "Each person gets a spatula or a fish slice and a small paper pancake, a coaster, or a bottle cap. Flip it in the air and catch it back on the spatula. Three tries each. A catch that stays on counts as 1. Sitting is fine. Write how many the team caught.",
    how: "Three flips each. Write how many stayed on the spatula."
  }),
  game({
    id: "balloon-stomp",
    name: "Balloon stomp",
    group: "Yard",
    unit: "Balloons left",
    tags: ["afternoon", "outdoor", "physical", "silly", "chaos", "team"],
    blurb: "Balloon on the ankle. Pop the others. Keep yours.",
    about: "Tie a balloon loosely to each ankle with wool. Stomp other balloons. Protect your own. When yours pops you sit out. One round of sixty seconds. Count how many of your team's balloons are still whole. Write that number.",
    how: "Sixty seconds. Write how many of your balloons survived."
  }),
  game({
    id: "ring-toss",
    name: "Ring toss",
    group: "Yard",
    unit: "Rings on",
    tags: ["afternoon", "outdoor", "physical", "all-ages", "quick"],
    blurb: "Toss rings onto a bottle. Each ringer is a point.",
    about: "Stand a bottle or a cone a few steps away. Each person throws three rings, or three loops of tape if you have no rings. A ring that stays on counts as 1. Elders stand closer. Write the team's total.",
    how: "Three throws each. Elders step closer. Write rings that stayed on."
  }),

  game({
    id: "straight-face",
    name: "Straight face",
    group: "Talk",
    pick: true,
    unit: "Rounds won",
    tags: ["evening", "late-night", "indoor", "silly", "1v1", "no-props"],
    blurb: "Make them laugh. First smile loses.",
    about: "Two people face each other. One tries to make the other laugh with a face, a noise, or a family impression. No touching. The first smile or laugh loses the round. Best of three. Elders can play seated. Write how many rounds the team won.",
    how: "No touching. First laugh loses. Write rounds won."
  }),
  game({
    id: "accent-duel",
    name: "Accent duel",
    group: "Talk",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "indoor", "silly", "creative", "all-ages"],
    blurb: "Read a shopping list in a ridiculous voice.",
    about: "Each team sends one volunteer. They read a short shopping list, bread, mango, ice, matches, in a voice the house picks: newsreader, pirate, sleepy, or a sports commentator. The other teams' elders score the commitment out of 10, not the accuracy. Write that score.",
    how: "One volunteer. Elders score the voice out of 10."
  }),
  game({
    id: "two-truths",
    name: "Two truths",
    group: "Talk",
    pick: true,
    unit: "Lies spotted",
    tags: ["evening", "indoor", "chill", "all-ages", "team", "no-props"],
    blurb: "Two true stories, one lie. The other teams guess.",
    about: "Each team tells three short stories about someone on the team. Two are true. One is invented. The other teams confer and point at the lie. A correct spot counts as 1 for the guessing team. Play until every team has told. Write how many lies your team spotted.",
    how: "Guess the lie. Write how many your team spotted."
  }),
  game({
    id: "song-snap",
    name: "Song snap",
    group: "Talk",
    unit: "Songs named",
    tags: ["evening", "late-night", "indoor", "creative", "all-ages", "team"],
    blurb: "Hum four notes. First team to name the song.",
    about: "Someone hums or taps the start of a song the house might know. No words. Teams shout the title. First correct shout counts as 1 for that team. Play ten snippets. Elders can ask for a second hum. Write how many your team named first.",
    how: "Ten hummed snippets. Write how many your team named first."
  }),
  game({
    id: "whisper-chain",
    name: "Whisper chain",
    group: "Talk",
    unit: "Words kept",
    tags: ["evening", "indoor", "silly", "all-ages", "team", "no-props"],
    blurb: "Whisper a sentence down the line. Last person says it aloud.",
    about: "The captain whispers a short sentence to the first player. They whisper it to the next, and so on. The last person says what they heard out loud. A point for each important word that survived, up to 5. Play twice and add. Write the team's total.",
    how: "Two sentences. Count words that survived, max 5 each. Write the total."
  }),
  game({
    id: "one-word-story",
    name: "One-word story",
    group: "Talk",
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "all-ages", "team", "no-props", "chill"],
    blurb: "Each person adds one word. The story has to make sense.",
    about: "Go around the team. Each person adds exactly one word to a story that starts with Once. No skipping, and no speeches. After two laps, the elders score the story out of 10 for sense and delight. Write that score.",
    how: "One word each, two laps. Elders score out of 10."
  }),
  game({
    id: "impression-hour",
    name: "Impression hour",
    group: "Talk",
    pick: true,
    unit: "Judge score",
    tags: ["late-night", "indoor", "silly", "creative", "all-ages"],
    blurb: "Do someone in this house. Kindly. The room guesses who.",
    about: "Volunteer only. One person does a fond impression of someone in the house: a walk, a laugh, a catchphrase. No cruelty. The other teams guess who it is, then the elders score the likeness and the kindness out of 10. Write that score.",
    how: "Kind impressions only. Elders score out of 10."
  }),
  game({
    id: "kind-roast",
    name: "Kind roast",
    group: "Talk",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "indoor", "silly", "creative", "team"],
    blurb: "Thirty seconds of affectionate teasing. No cheap shots.",
    about: "One volunteer teases their own team for thirty seconds. It has to be fond, specific, and funny. No looks, no old hurts. The other teams' elders score the laughs and the kindness out of 10. Write that score.",
    how: "Thirty seconds, fond only. Elders score out of 10."
  }),
  game({
    id: "finish-line",
    name: "Finish the line",
    group: "Talk",
    unit: "Lines finished",
    tags: ["evening", "indoor", "creative", "all-ages", "team", "no-props", "quick"],
    blurb: "Hear half a sentence. Finish it as a team.",
    about: "Read the start of a sentence about this holiday. The team has ten seconds to finish it in a way the house accepts as funny or true. Play eight starts. A finished line the caller accepts counts as 1. Write how many the team landed.",
    how: "Eight starts, ten seconds each. Write accepted finishes."
  }),
  game({
    id: "news-desk",
    name: "News desk",
    group: "Talk",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "silly", "team"],
    blurb: "Report a tiny household event as breaking news.",
    about: "Give the team a tiny event: the ice finished, someone found a gecko, the rice stuck. They have one minute to report it as breaking news, with a reporter and a witness. Elders score the drama out of 10. Write that score.",
    how: "One minute of fake news. Elders score out of 10."
  }),
  game({
    id: "emoji-guess",
    name: "Emoji guess",
    group: "Talk",
    pick: true,
    unit: "Guessed",
    tags: ["late-night", "indoor", "creative", "quick", "team"],
    blurb: "Show three emoji. The team names the film, food, or place.",
    about: "One person types three emoji on a phone, no letters. The team guesses the film, dish, island, or family joke. Sixty seconds, as many as they can. Rotate who sets the emoji. Write how many the team guessed.",
    how: "Three emoji, no letters. Write how many the team guessed."
  }),
  game({
    id: "debate-club",
    name: "Silly debate",
    group: "Talk",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "all-ages", "team", "no-props"],
    blurb: "Defend a ridiculous motion for forty seconds.",
    about: "Draw a motion such as Breakfast should be dessert, or Sandals are formal wear. One speaker has forty seconds to defend it. The team may heckle with one cheer. Elders score the argument out of 10. Write that score.",
    how: "Forty seconds on a silly motion. Elders score out of 10."
  }),

  game({
    id: "rhyme-race",
    name: "Rhyme race",
    group: "Mind",
    unit: "Rhymes",
    tags: ["morning", "evening", "indoor", "quick", "all-ages", "no-props", "team"],
    blurb: "A word is called. Rhyme as many as you can in twenty seconds.",
    about: "Call a simple word: sea, cake, star. The team shouts rhymes. No repeats. Made-up words do not count. Twenty seconds. Play four words and add the rhymes. Write the total.",
    how: "Four words, twenty seconds each. Write the total rhymes."
  }),
  game({
    id: "alphabet-sprint",
    name: "Alphabet sprint",
    group: "Mind",
    higher: false,
    unit: "Seconds",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "team", "quick"],
    blurb: "Go around the team. Each person says the next letter.",
    about: "The team says the alphabet, one letter per person, in order, as fast as they can. A wrong letter starts that lap again. Elders can have the list written in front of them. Time one clean lap. Write seconds. Lower is better.",
    how: "One letter each, in order. Write seconds for a clean lap. Lower wins."
  }),
  game({
    id: "i-spy",
    name: "I spy",
    group: "Mind",
    unit: "Spotted",
    tags: ["morning", "indoor", "outdoor", "chill", "all-ages", "no-props", "team"],
    blurb: "I spy with my little eye. First correct guess scores.",
    about: "Someone spies something everyone can see from where they sit. They give a colour or a first letter. The team guesses. Play eight spies, rotating who spies. A correct guess counts as 1. Write how many the team got.",
    how: "Eight spies. Write how many the team guessed."
  }),
  game({
    id: "clap-pattern",
    name: "Clap pattern",
    group: "Mind",
    unit: "Patterns copied",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "quick"],
    blurb: "Watch a clap pattern. Copy it back.",
    about: "A caller claps a short pattern, starting with three claps and growing. The team copies it together. A clean copy counts as 1. Stop when they miss twice. Write how many patterns the team copied.",
    how: "Copy the claps. Write how many clean copies."
  }),
  game({
    id: "riddle-round",
    name: "Riddle round",
    group: "Mind",
    unit: "Solved",
    tags: ["morning", "evening", "indoor", "chill", "all-ages", "no-props", "team"],
    blurb: "Six short riddles. Confer, then answer.",
    about: "Read six short riddles. The team has twenty seconds each. A solved riddle counts as 1. Elders can ask for the riddle a second time. Write how many the team solved, out of 6.",
    how: "Six riddles. Write how many solved."
  }),
  game({
    id: "estimate-it",
    name: "Estimate it",
    group: "Mind",
    higher: false,
    pick: true,
    unit: "Off by",
    tags: ["afternoon", "indoor", "chill", "all-ages", "team"],
    blurb: "Guess a length, a count, or a time. Closest wins.",
    about: "Pick something you can check: steps across the veranda, sweets in a bowl, seconds to boil the kettle story. Each team writes one guess. Measure for real. Write how far the team's guess was. Lower is better.",
    how: "One guess, then measure. Write the gap. Lower wins."
  }),
  game({
    id: "spot-change",
    name: "Spot the change",
    group: "Mind",
    unit: "Changes found",
    tags: ["afternoon", "indoor", "chill", "all-ages", "team"],
    blurb: "Look at the tray. Close your eyes. Find what moved.",
    about: "Lay eight things on a tray. The team looks for fifteen seconds, then looks away. Change three things: swap two, hide one, turn one over. They have thirty seconds to name the changes. A found change counts as 1. Write how many they found, out of 3.",
    how: "Three changes. Write how many the team found."
  }),
  game({
    id: "map-house",
    name: "Map the house",
    group: "Mind",
    unit: "Rooms placed",
    tags: ["morning", "indoor", "creative", "all-ages", "team", "chill"],
    blurb: "Draw this house from memory. Score the rooms that land.",
    about: "No walking around. From the table, the team draws a rough map of this house: kitchen, veranda, rooms they actually use. A room in roughly the right place counts as 1. Cap the score at 8. Write how many rooms landed.",
    how: "Draw from memory. Write rooms in the right place, max 8."
  }),
  game({
    id: "hum-that",
    name: "Hum that",
    group: "Mind",
    pick: true,
    unit: "Tunes named",
    tags: ["evening", "indoor", "creative", "all-ages", "no-props", "team"],
    blurb: "One person hums. The team names the tune.",
    about: "One player hums a tune with no words. Christmas carols, ads, family songs. The team has twenty seconds. Play six tunes, rotating who hums. A correct title counts as 1. Write how many the team named.",
    how: "Six hummed tunes. Write how many named."
  }),
  game({
    id: "code-word",
    name: "Code word",
    group: "Mind",
    unit: "Cracked",
    tags: ["evening", "indoor", "chill", "team", "quick"],
    blurb: "A word with the letters shuffled. Unscramble it.",
    about: "Write a scrambled word the family knows, mango as gomna, Christmas as ssamtirhc. The team has twenty seconds. Play eight words. A crack counts as 1. Write how many the team solved.",
    how: "Eight scrambles. Write how many solved."
  }),

  game({
    id: "captain-says",
    name: "Captain says",
    group: "Lead",
    unit: "Still in",
    tags: ["morning", "afternoon", "indoor", "outdoor", "all-ages", "no-props", "team", "quick"],
    blurb: "Only move when the caller says Captain says.",
    about: "A caller gives actions. Move only if they first say Captain says. A move without those words sits you down. Elders can play seated, using hands only. Play until one team still has people, or for two minutes. Write how many of your team are still in.",
    how: "Seated hands-only is fine. Write how many of your team stayed in."
  }),
  game({
    id: "minefield",
    name: "Minefield",
    group: "Lead",
    pick: true,
    unit: "Crossed",
    tags: ["afternoon", "indoor", "outdoor", "team", "all-ages"],
    blurb: "Guide a blindfolded partner around cups on the floor.",
    about: "Scatter plastic cups as mines. One partner wears a scarf as a blindfold. The other may only use words, left, stop, small step. No touching. Each safe crossing counts as 1. Elders can walk without a blindfold if they prefer, still guided by words. Write how many of your team crossed cleanly.",
    how: "Words only. Write clean crossings."
  }),
  game({
    id: "blind-builder",
    name: "Blind builder",
    group: "Lead",
    pick: true,
    unit: "Cups stacked",
    tags: ["afternoon", "indoor", "team", "silly"],
    blurb: "One builder is blindfolded. The team talks the tower up.",
    about: "One person wears a scarf and stacks cups. The team may talk, but nobody else may touch a cup. Sixty seconds. Count the cups in the tallest standing tower. Write that number.",
    how: "Sixty seconds. Only the builder touches cups. Write the tower height."
  }),
  game({
    id: "human-bridge",
    name: "Human bridge",
    group: "Lead",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "outdoor", "physical", "team", "creative"],
    blurb: "Get a ball across using only bodies and one cup.",
    about: "Move a ball or a lime from a start cup to a finish cup. The ball may not be thrown. People can make a ramp with arms, a lap, or a line of cups they hold. Time the team. Elders can be the finish, sitting with the cup. Write seconds. Lower is better.",
    how: "No throwing. Write seconds. Lower wins."
  }),
  game({
    id: "follow-hands",
    name: "Follow the hands",
    group: "Lead",
    unit: "Moves copied",
    tags: ["morning", "indoor", "chill", "all-ages", "no-props", "team"],
    blurb: "The leader moves. The team copies, one beat later.",
    about: "A leader makes a slow sequence of hand moves, four moves, then six, then eight. The team copies together. A clean copy counts as 1. Seated is the whole game. Write how many sequences the team copied.",
    how: "Copy the hands. Write clean sequences."
  }),
  game({
    id: "quiet-line",
    name: "Quiet line",
    group: "Lead",
    higher: false,
    unit: "Seconds",
    tags: ["afternoon", "indoor", "team", "no-props", "chill"],
    blurb: "Line up by birthday without talking.",
    about: "The team lines up from earliest birthday in the year to latest, month and day only. No talking, no phones. Pointing is allowed. Time them until they stand in an order the captain checks. Write seconds. Lower is better.",
    how: "No talking. Write seconds. Lower wins."
  }),
  game({
    id: "conductor",
    name: "Kitchen conductor",
    group: "Lead",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "silly", "team"],
    blurb: "Conduct the team as a kitchen orchestra.",
    about: "Each player gets a spoon, a cup, or their hands. One conductor leads a twenty-second piece. They can start, stop, and point for solos. Elders score the music and the following out of 10. Write that score.",
    how: "Twenty seconds of kitchen music. Elders score out of 10."
  }),
  game({
    id: "rescue-plan",
    name: "Rescue plan",
    group: "Lead",
    unit: "Judge score",
    tags: ["evening", "indoor", "creative", "team", "all-ages", "chill"],
    blurb: "Plan a silly rescue in one minute, then present it.",
    about: "The captain reads a silly problem: the pudding is on the roof, the dog has the keys. The team has one minute to plan, then thirty seconds to present the rescue. Elders score the plan out of 10. Write that score.",
    how: "One minute to plan, thirty to present. Elders score out of 10."
  }),

  game({
    id: "ten-dance",
    name: "Ten-second dance",
    group: "Person",
    pick: true,
    unit: "Judge score",
    tags: ["late-night", "indoor", "silly", "physical", "creative", "all-ages"],
    blurb: "Ten seconds of dancing. Elders score the joy.",
    about: "Volunteer or spin a name. That person dances for ten seconds to whatever is playing, or to clapping. Sitting dances count: shoulders, hands, a chair spin if it is safe. Elders score the joy out of 10, not the skill. Write the team's best score.",
    how: "Ten seconds. Seated dance counts. Elders score out of 10."
  }),
  game({
    id: "postcard-poem",
    name: "Postcard poem",
    group: "Person",
    unit: "Judge score",
    tags: ["morning", "evening", "indoor", "creative", "all-ages", "chill"],
    blurb: "Four lines about this house. Read them out.",
    about: "The team has three minutes to write four lines about this holiday. Anyone can scribe. Then someone reads it. Elders score the picture it paints out of 10. Write that score.",
    how: "Four lines, three minutes. Elders score out of 10."
  }),
  game({
    id: "whistle-tune",
    name: "Whistle tune",
    group: "Person",
    pick: true,
    unit: "Tunes named",
    tags: ["afternoon", "evening", "indoor", "creative", "all-ages", "no-props"],
    blurb: "Whistle or hum. Your team names the tune.",
    about: "One person whistles, or hums if whistling will not come. No words, no rhythm clapped as a hint. The team has twenty seconds. Play five tunes. A correct name counts as 1. Write how many the team named.",
    how: "Five tunes. Write how many named."
  }),
  game({
    id: "portrait-dash",
    name: "Portrait dash",
    group: "Person",
    pick: true,
    unit: "Judge score",
    tags: ["afternoon", "indoor", "creative", "silly", "all-ages", "quick"],
    blurb: "Thirty seconds to draw a teammate. The room guesses who.",
    about: "One artist, thirty seconds, no letters. Draw a teammate. The other teams guess who it is, then elders score the likeness out of 10, generously. Write that score.",
    how: "Thirty seconds, no letters. Elders score out of 10."
  }),
  game({
    id: "fold-off",
    name: "Fold-off",
    group: "Person",
    pick: true,
    unit: "Judge score",
    tags: ["morning", "afternoon", "indoor", "creative", "all-ages", "chill"],
    blurb: "Fold a serviette into something the house can name.",
    about: "Each team gets two paper serviettes and two minutes. Fold a boat, a hat, a bird, anything with a name. Elders score the fold out of 10. Write that score.",
    how: "Two minutes, two serviettes. Elders score out of 10."
  }),
  game({
    id: "family-walk",
    name: "Family walk",
    group: "Person",
    pick: true,
    unit: "Guessed",
    tags: ["evening", "indoor", "silly", "all-ages", "no-props"],
    blurb: "Walk like someone in the family. The room guesses who.",
    about: "One person walks across the room as someone in this family: a busy cook, a sleepy uncle, a child on a mission. Kind only. The other teams guess who. A correct guess for the walking team counts as 1 if the room got it, or the walkers score 1 if they fooled the room. Keep it simple: write how many walks the room guessed right, then the captain can flip it if you played the fooling version. Default: write how many of your walks were guessed. Higher means the likeness landed.",
    how: "Kind walks only. Write how many the room guessed. Higher wins."
  }),
  game({
    id: "hum-hero",
    name: "Hum hero",
    group: "Person",
    pick: true,
    unit: "Judge score",
    tags: ["evening", "late-night", "indoor", "creative", "all-ages", "no-props"],
    blurb: "Hum a hero theme, or invent one. Elders score the drama.",
    about: "One volunteer hums a hero entrance for ten seconds. It can be a known theme or a brand new one. Elders score the drama out of 10. Write that score.",
    how: "Ten seconds of humming. Elders score out of 10."
  }),
  game({
    id: "kitchen-band",
    name: "Kitchen band",
    group: "Person",
    unit: "Judge score",
    tags: ["evening", "late-night", "indoor", "creative", "silly", "team", "all-ages"],
    blurb: "Play a chorus on pots, cups, and spoons.",
    about: "The team has one minute to practise, then twenty seconds to play a chorus the house might recognise, using only kitchen things and hands. No phones. Elders score the tune and the togetherness out of 10. Write that score.",
    how: "Twenty seconds on pots and spoons. Elders score out of 10."
  })
];

const PODIUM = [4, 3, 2, 1];

function score(mode, extra = {}) {
  return { mode, pointsMap: PODIUM, award: extra.award || "rank", ...extra };
}

const SCORING = {
  "elder-freeze": score("elimination", { label: "Last standing", hint: "Tap the winning house. Runner-up and Elder style bonus are optional.", unit: "houses", styleBonus: 1 }),
  "sock-toss": score("points", { label: "Socks in", hint: "Count socks that stayed in the bucket.", unit: "socks" }),
  parade: score("placement", { label: "Parade order", hint: "Elders pick 1st through 4th. Each house once.", unit: "place" }),
  trivia: score("points", { label: "Correct", hint: "How many of the ten the house got right.", unit: "correct", max: 10 }),
  "egg-spoon": score("timed", { label: "Relay time", hint: "Fastest house wins.", unit: "seconds", higher: false }),
  balloons: score("points", { label: "Steps apart", hint: "Last clean catch, in steps.", unit: "steps" }),
  beanbag: score("points", { label: "Zone points", hint: "Add the house total from 1, 3, and 5.", unit: "points" }),
  "cup-stack": score("points", { label: "Stacks", hint: "Full up-and-down stacks in the minute.", unit: "stacks" }),
  charades: score("points", { label: "Guessed", hint: "How many the house guessed.", unit: "guessed" }),
  thirty: score("points", { label: "Correct", hint: "Total names landed across five rounds.", unit: "correct" }),
  impostor: score("elimination", { label: "Winning side", hint: "Tap the house on the winning side. Runner-up optional.", unit: "houses" }),
  pictionary: score("points", { label: "Guessed", hint: "How many drawings the house guessed.", unit: "guessed" }),
  sponge: score("elder_judge", { label: "Fill score", hint: "Elders score the bucket 1 to 10.", unit: "score", max: 10 }),
  limbo: score("elder_judge", { label: "Limbo score", hint: "Having a go counts. Score 1 to 10.", unit: "score", max: 10 }),
  tug: score("points", { label: "Rounds won", hint: "Best of three. Stop if it strains.", unit: "rounds" }),
  "green-light": score("points", { label: "Correct", hint: "True green thumbs only.", unit: "correct" }),
  "spoon-snap": score("points", { label: "Rounds won", hint: "First hand on the real word.", unit: "rounds" }),
  "stop-on-ten": score("timed", { label: "Seconds off", hint: "Closest to ten wins. Enter the miss, not the clock.", unit: "seconds off", higher: false }),
  "slow-race": score("timed", { label: "Slow time", hint: "Last walker wins. Feet keep moving.", unit: "seconds", higher: true }),
  "odd-one": score("points", { label: "Correct", hint: "Eight rounds. Count the odd ones named.", unit: "correct" }),
  "count-jar": score("points", { label: "Sweets off", hint: "Gap from the true count. Closest wins.", unit: "off", higher: false }),
  "memory-tray": score("points", { label: "Items named", hint: "How many the house remembered.", unit: "items" }),
  "the-route": score("points", { label: "Steps remembered", hint: "Max 5, in order.", unit: "steps", max: 5 }),
  "silent-captain": score("points", { label: "Score", hint: "Out of 5. Silence counts.", unit: "score", max: 5 }),
  "who-goes": score("points", { label: "Points", hint: "Challenge plus sharing the turn.", unit: "points" }),
  "know-your-people": score("points", { label: "Places right", hint: "Predicted places that landed.", unit: "places" }),
  "the-briefing": score("points", { label: "Shapes landed", hint: "Shapes in roughly the right place.", unit: "shapes" }),
  "wrong-hand": score("elder_judge", { label: "Star charm", hint: "Elders score charm 1 to 10.", unit: "score", max: 10 }),
  "name-five": score("points", { label: "Good answers", hint: "Twenty seconds, rotate who answers.", unit: "answers" }),
  "sound-map": score("points", { label: "Sounds", hint: "Only sounds that were really there.", unit: "sounds" }),
  "house-minute": score("elder_judge", { label: "Delight", hint: "Volunteer only. Elders score 1 to 10.", unit: "score", max: 10 }),
  "keep-up": score("points", { label: "Taps", hint: "Three rounds, add the taps.", unit: "taps" }),
  "bottle-flip": score("points", { label: "Landed", hint: "Ten flips. Standing landings count.", unit: "landed" }),
  "paper-plane": score("points", { label: "Steps", hint: "Best flight, heel to toe.", unit: "steps" }),
  "coin-slide": score("points", { label: "Coins in", hint: "Coins that stayed in the bowl.", unit: "coins" }),
  "sandal-toss": score("points", { label: "Steps", hint: "Best throw, in steps.", unit: "steps" }),
  "orange-pass": score("timed", { label: "Pass time", hint: "Chin to chin. Fastest wins.", unit: "seconds", higher: false }),
  "mini-putt": score("points", { label: "Taps", hint: "Add every tap. Fewest wins.", unit: "taps", higher: false }),
  "hot-potato": score("points", { label: "Rounds survived", hint: "Five stops. Count rounds still in.", unit: "rounds" }),
  statues: score("placement", { label: "Freeze rank", hint: "Elders rank the four houses after the freeze rounds.", unit: "place" }),
  "blind-taste": score("points", { label: "Correct", hint: "Three tastes. Count names.", unit: "correct", max: 3 }),
  categories: score("points", { label: "Answers", hint: "One minute, no repeats.", unit: "answers" }),
  "who-am-i": score("points", { label: "Named", hint: "Five turns. Count names.", unit: "named" }),
  "crab-walk": score("timed", { label: "Crab time", hint: "Last crab home. Fastest wins.", unit: "seconds", higher: false }),
  "flip-flop-relay": score("timed", { label: "Relay time", hint: "One pair of slops. Fastest wins.", unit: "seconds", higher: false }),
  "noodle-joust": score("points", { label: "Rounds won", hint: "Shoulder taps only.", unit: "rounds" }),
  "lime-roll": score("timed", { label: "Roll time", hint: "Hands off the lime. Fastest wins.", unit: "seconds", higher: false }),
  "towel-tail": score("points", { label: "Tails tucked", hint: "Three rounds. Count tails left.", unit: "tails" }),
  "bucket-line": score("points", { label: "Cups poured", hint: "Cups that reached the end bucket.", unit: "cups" }),
  hopscotch: score("points", { label: "Clean runs", hint: "Two tries each. Lines don't count.", unit: "runs" }),
  "shadow-freeze": score("points", { label: "Caught moving", hint: "Fewest catches wins.", unit: "catches", higher: false }),
  "cup-carry": score("timed", { label: "Carry time", hint: "Walk the full cup. Fastest wins.", unit: "seconds", higher: false }),
  "pillow-hop": score("timed", { label: "Hop time", hint: "Pillow stays at the knees.", unit: "seconds", higher: false }),
  "three-legs": score("timed", { label: "Pair time", hint: "Loose scarf. Fastest pair wins.", unit: "seconds", higher: false }),
  "spatula-race": score("points", { label: "Landed", hint: "Three flips each.", unit: "landed" }),
  "balloon-stomp": score("points", { label: "Balloons left", hint: "Count balloons still tied at the whistle.", unit: "balloons" }),
  "ring-toss": score("points", { label: "Rings on", hint: "Three throws each.", unit: "rings" }),
  "straight-face": score("points", { label: "Rounds won", hint: "First smile loses.", unit: "rounds" }),
  "accent-duel": score("elder_judge", { label: "Voice", hint: "Commitment, not accuracy. 1 to 10.", unit: "score", max: 10 }),
  "two-truths": score("points", { label: "Lies spotted", hint: "Correct spots score.", unit: "lies" }),
  "song-snap": score("points", { label: "Songs named", hint: "First correct shout.", unit: "songs" }),
  "whisper-chain": score("points", { label: "Words kept", hint: "Two sentences, max 5 words each.", unit: "words" }),
  "one-word-story": score("elder_judge", { label: "Story", hint: "Sense and delight, 1 to 10.", unit: "score", max: 10 }),
  "impression-hour": score("elder_judge", { label: "Likeness", hint: "Kind impressions. 1 to 10.", unit: "score", max: 10 }),
  "kind-roast": score("elder_judge", { label: "Roast", hint: "Fond only. 1 to 10.", unit: "score", max: 10 }),
  "finish-line": score("points", { label: "Lines finished", hint: "Eight starts.", unit: "lines" }),
  "news-desk": score("elder_judge", { label: "Drama", hint: "Breaking news energy, 1 to 10.", unit: "score", max: 10 }),
  "emoji-guess": score("points", { label: "Guessed", hint: "Three emoji, no letters.", unit: "guessed" }),
  "debate-club": score("elder_judge", { label: "Argument", hint: "Forty seconds. 1 to 10.", unit: "score", max: 10 }),
  "rhyme-race": score("points", { label: "Rhymes", hint: "Four words, add the rhymes.", unit: "rhymes" }),
  "alphabet-sprint": score("timed", { label: "Lap time", hint: "One clean alphabet lap.", unit: "seconds", higher: false }),
  "i-spy": score("points", { label: "Spotted", hint: "Eight spies.", unit: "spotted" }),
  "clap-pattern": score("points", { label: "Patterns copied", hint: "Clean copies only.", unit: "patterns" }),
  "riddle-round": score("points", { label: "Solved", hint: "Six riddles.", unit: "solved", max: 6 }),
  "estimate-it": score("points", { label: "Off by", hint: "Gap from the real measure.", unit: "off", higher: false }),
  "spot-change": score("points", { label: "Changes found", hint: "Out of 3.", unit: "changes", max: 3 }),
  "map-house": score("points", { label: "Rooms placed", hint: "Max 8.", unit: "rooms", max: 8 }),
  "hum-that": score("points", { label: "Tunes named", hint: "Six hummed tunes.", unit: "tunes" }),
  "code-word": score("points", { label: "Cracked", hint: "Eight scrambles.", unit: "cracked" }),
  "captain-says": score("points", { label: "Still in", hint: "Count players still in after two minutes.", unit: "players" }),
  minefield: score("points", { label: "Crossed", hint: "Clean crossings only.", unit: "crossings" }),
  "blind-builder": score("points", { label: "Cups stacked", hint: "Tallest standing tower.", unit: "cups" }),
  "human-bridge": score("timed", { label: "Cross time", hint: "No throwing. Fastest wins.", unit: "seconds", higher: false }),
  "follow-hands": score("points", { label: "Moves copied", hint: "Clean sequences.", unit: "moves" }),
  "quiet-line": score("timed", { label: "Line time", hint: "No talking. Fastest correct line.", unit: "seconds", higher: false }),
  conductor: score("elder_judge", { label: "Orchestra", hint: "Music and following, 1 to 10.", unit: "score", max: 10 }),
  "rescue-plan": score("elder_judge", { label: "Plan", hint: "Silly rescue, 1 to 10.", unit: "score", max: 10 }),
  "ten-dance": score("elder_judge", { label: "Joy", hint: "Ten seconds. Joy, not skill.", unit: "score", max: 10 }),
  "postcard-poem": score("elder_judge", { label: "Poem", hint: "Four lines. 1 to 10.", unit: "score", max: 10 }),
  "whistle-tune": score("points", { label: "Tunes named", hint: "Five tunes.", unit: "tunes" }),
  "portrait-dash": score("elder_judge", { label: "Likeness", hint: "Generous 1 to 10.", unit: "score", max: 10 }),
  "fold-off": score("elder_judge", { label: "Fold", hint: "Named fold, 1 to 10.", unit: "score", max: 10 }),
  "family-walk": score("points", { label: "Guessed", hint: "Walks the room named.", unit: "guessed" }),
  "hum-hero": score("elder_judge", { label: "Drama", hint: "Hero hum, 1 to 10.", unit: "score", max: 10 }),
  "kitchen-band": score("elder_judge", { label: "Band", hint: "Tune and togetherness, 1 to 10.", unit: "score", max: 10 })
};

export const games = builtInGames.map((item) => {
  const scoring = SCORING[item.id] || score("points", {
    label: item.unit,
    unit: item.unit,
    hint: item.how || "",
    higher: item.higher !== false,
    award: item.entry === "points" ? "direct" : "rank"
  });
  return {
    ...item,
    scoring,
    unit: scoring.unit || item.unit,
    higher: scoring.higher !== false,
    entry: scoring.award === "direct" ? "points" : item.entry
  };
});

export const groups = ["All", "Yard", "Talk", "Mind", "Lead", "Person"];

export const tagChoices = [
  "morning",
  "afternoon",
  "evening",
  "late-night",
  "silly",
  "creative",
  "physical",
  "chill",
  "chaos",
  "all-ages",
  "quick",
  "no-props",
  "team",
  "1v1",
  "indoor",
  "outdoor",
  "family",
  "elders",
  "active"
];

export const tagPresets = [
  { id: "all", label: "All" },
  { id: "silly", label: "Silly", tags: ["silly"] },
  { id: "no-props", label: "No Props", tags: ["no-props"] },
  { id: "all-ages", label: "All Ages", tags: ["all-ages"] },
  { id: "morning", label: "Morning", tags: ["morning"] },
  { id: "afternoon", label: "Afternoon", tags: ["afternoon"] },
  { id: "night", label: "Night", any: ["evening", "late-night"] },
  { id: "quick", label: "Quick", tags: ["quick"] }
];

export function players() {
  return teams.flatMap((team) => team.players.map((player) => ({ ...player, teamId: team.id, teamName: team.name })));
}

export function teamById(id) {
  return teams.find((team) => team.id === id);
}

export function gameById(id) {
  return games.find((item) => item.id === id);
}

export function gameHaystack(game) {
  return `${game.name} ${game.blurb || ""} ${game.about || ""} ${game.how || ""} ${game.group || ""} ${(game.tags || []).join(" ")}`.toLowerCase();
}

export function gameMatchesTags(game, selected = [], night = false) {
  const tags = game.tags || [];
  if (night && !tags.includes("evening") && !tags.includes("late-night")) return false;
  return selected.every((tag) => tags.includes(tag));
}
