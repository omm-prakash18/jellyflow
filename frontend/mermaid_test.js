const fs = require('fs');
const mermaid = require('mermaid');
const text = `graph TD
  A["A"]
`;
mermaid.render('x', text)
  .then((result) => fs.writeFileSync('mermaid_test.out', 'OK:' + result.svg.length))
  .catch((e) => fs.writeFileSync('mermaid_test.out', 'ERR:' + e.toString()));
