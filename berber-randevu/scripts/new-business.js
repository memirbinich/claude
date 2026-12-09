'use strict';
// Usage: npm run new-business -- --name "Ali Usta Berber" --password "..." [--slug aliusta] [--phone +905..] [--email sahip@ornek.com]
//        [--address "..."] [--city İzmir] [--district Konak] [--lat 38.4 --lng 27.1]
const { createBusiness, passwordProblem } = require('./lib');

const args = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') ? true : argv[++i];

const pwProblem = args.password && passwordProblem(String(args.password), [args.slug, args.name]);
if (pwProblem) { console.error('Şifre uygun değil:', pwProblem); process.exit(1); }
if (!args.name || !args.password) {
  console.error('Kullanım: npm run new-business -- --name "İşletme Adı" --password "en-az-10-karakter-harf-ve-rakam" [--slug adres] [--phone +90...] [--email sahip@ornek.com] [--address ...] [--city ...] [--district ...] [--lat .. --lng ..]');
  process.exit(1);
}
try {
  const { slug } = createBusiness({
    name: args.name, slug: args.slug, password: args.password, phone: args.phone, ownerEmail: args.email,
    address: args.address, city: args.city, district: args.district,
    lat: args.lat ? Number(args.lat) : null, lng: args.lng ? Number(args.lng) : null,
  });
  console.log(`Oluşturuldu → /${slug}  (panel: /admin, işletme adresi "${slug}")`);
  console.log('Hizmetleri, çalışma saatlerini ve diğer bilgileri panelden düzenleyebilirsiniz.');
} catch (e) {
  console.error('Hata:', e.message);
  process.exit(1);
}
