// comprobaciones con nombre; al final sale con error si algo falló
let mal=0,n=0;module.exports={ok(t,c,x){n++;if(c)console.log('  ✓',t);else{mal++;console.log('  ✗',t,x===undefined?'':JSON.stringify(x))}},fin(){console.log(`${n-mal} de ${n} bien`);process.exit(mal?1:0)}};
