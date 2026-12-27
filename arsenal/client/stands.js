    const slot=World.STANDS[2*index+(s>0?1:0)].model;
    const model=actors[slot],name=castNames[slot].toUpperCase();
    const display=cutaway(s*3.3,16,.93);display.add(hallPlinth(name));
    const figure=new T.Group();figure.name=name;figure.position.y=.82;display.add(figure);
    fitExhibit(figure,model,index);
    (suites[index].stands??=[]).push(display);
    block(s*3.3,16,1.4,1.05,3.18);
  }
  // The open passage is shared by all floors. Continue the sign's verde
  // marble down both faces, leaving the sliding pocket and readers clear.
  if(index===0)for(const s of [-1,1]){
    for(const dir of [-1,1]){
      instance(entry,cube,signStone,s*1.8,1.52,12+dir*.127,3.04,.48,.078,white,0,s*PI/2);
      box(s*1.575,1.52,12+dir*.168,.03,3.04,.008,brass,entry,trim);
      box(s*1.807,.083,12+dir*.13,.494,.166,.09,bronze,entry,trim);
      box(s*1.807,.171,12+dir*.13,.494,.01,.09,brass,entry,trim);
    }
    // Close the border at the first grout joint: 2 m office, 1.5 m hall.
    const end=s<0?10:13.5;
    instance(entry,cube,signStone,s*1.29,.001,11.75,3.24,.002,.13,white,PI/2);
    box(0,.001,end-s*.065,2.71,.002,.13,white,entry,signStone);
    box(s*1.212,.001,11.75,.026,.002,3.24,brass,entry,trim);
    box(0,.001,end-s*.143,2.398,.002,.026,brass,entry,trim);
  }
