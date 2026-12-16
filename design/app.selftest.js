// Проверка логики аккордов и парсера: node design/app.selftest.js
const vm=require('vm'),fs=require('fs'),assert=require('assert');
const ctx={window:{},document:{},console};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname+'/app.js','utf8')+';this.T={transpose,substitute,isBarre,toChordPro,chordsIn,showName,isChordLine};',ctx);
const T=ctx.T;
assert.equal(T.transpose('Am',2),'Bm');
assert.equal(T.transpose('A#m',0),'Bbm');
assert.equal(T.transpose('Hm',-2),'Am');
assert.equal(T.transpose('C7',-1),'B7');
assert.equal(T.substitute('F'),'Fmaj7');
assert.ok(T.isBarre('F')&&!T.isBarre('Fmaj7'));
assert.equal(T.showName('Bm',true),'Hm');
assert.equal(T.showName('Bb',true),'Bb');
assert.ok(!T.isChordLine('А я иду'));
assert.equal(T.toChordPro('Am    Dm\nВечер над горой'),'[Am]Вечер [Dm]над горой');
assert.equal(T.toChordPro('Припев:\n[C]Ала-Тоо'),'# Припев\n[C]Ала-Тоо');
assert.deepEqual([...T.chordsIn('[Am]a [G]b [Am]c')],['Am','G']);
console.log('ok');
