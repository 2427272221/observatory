import sharp from 'sharp';
for(const size of [96,180,192,512]){
  await sharp('public/icons/armillary.svg',{density:144}).resize(size).png().toFile('public/icons/ring-'+size+'.png');
}
