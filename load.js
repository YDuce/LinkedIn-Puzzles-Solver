// Loads every game in Node, from the same file list the extension uses: require("./load.js").zip
const { content_scripts } = require("./extension/manifest.json");
for (const file of content_scripts[0].js) require(`./extension/${file}`);
module.exports = Games.all;
