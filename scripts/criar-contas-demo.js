require('dotenv').config();
const { initializeFirebase, admin } = require('../config/firebase');
const { providers } = require('../data/catalog');

async function main() {
  const senhaDemo = process.env.DEMO_PASSWORD;
  if (!senhaDemo || senhaDemo.length < 12) {
    throw new Error('DEMO_PASSWORD em falta ou demasiado curto: define pelo menos 12 caracteres no ambiente (.env).');
  }

  initializeFirebase();

  for (const provider of providers) {
    const email = `${provider.id}@demo.serviperto.pt`;
    try {
      const existente = await admin.auth().getUserByEmail(email).catch(() => null);
      if (existente) {
        await admin.auth().updateUser(existente.uid, { password: senhaDemo });
        console.log(`${email} — já existia; palavra-passe atualizada (uid ${existente.uid})`);
        continue;
      }

      const criado = await admin.auth().createUser({
        uid: provider.id,
        email,
        emailVerified: true,
        displayName: provider.nome,
        password: senhaDemo,
      });
      console.log(`${email} — criado (uid ${criado.uid})`);
    } catch (erro) {
      console.error(`${email} — ERRO: ${erro.message}`);
    }
  }

  console.log('\nContas de demonstração sincronizadas com DEMO_PASSWORD do ambiente.');
}

main().catch((erro) => {
  console.error('Erro:', erro.message);
  process.exitCode = 1;
});
