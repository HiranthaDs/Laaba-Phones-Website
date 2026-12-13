const url='https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3959.275427373487!2d79.99368030000001!3d7.0940394!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3ae2fb004ada2915%3A0x1aa6f537edc7b1ca!2sLaaba%20Phones!5e0!3m2!1sen!2slk!4v1797165679901!5m2!1sen!2slk';
const html=await(await fetch(url)).text();
for (const term of ['Laaba Phones','79.99','7.09']) { const pos=html.indexOf(term);console.log(term,html.slice(Math.max(0,pos-180),pos+400)); }
