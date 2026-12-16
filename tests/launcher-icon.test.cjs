const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../android');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
function pngSize(p) {
    const png = fs.readFileSync(path.join(root, 'app/src/main/res',p));
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(png.subarray(12,16).toString(),'IHDR');
    return [png.readUInt32BE(16),png.readUInt32BE(20)];
}
test('Android launcher uses the official legacy and adaptive icon assets', () => {
    const manifest = read('app/src/main/AndroidManifest.xml');
    assert.match(manifest,/android:icon="@mipmap\/ic_launcher"/);
    assert.match(manifest,/android:roundIcon="@mipmap\/ic_launcher"/);
    const adaptive = read('app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml');
    assert.match(adaptive,/<adaptive-icon\b/);
    assert.match(adaptive,/<foreground android:drawable="@drawable\/ic_launcher_art"/);
    assert.deepEqual(pngSize('mipmap-xxxhdpi/ic_launcher.png'),[192,192]);
    assert.deepEqual(pngSize('drawable-nodpi/ic_launcher_art.png'),[432,432]);
    assert.match(read('app/build.gradle'),/applicationId 'de\.donnerfaust\.axtundklaue'/);
    assert.ok(Number(read('native-revision.txt').trim()) >= 5);
});
