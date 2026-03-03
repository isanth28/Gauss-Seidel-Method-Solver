let stepsData = [];
let errorChart = null;
let residualChart = null;

/* ---------------- TAB SWITCH ---------------- */

function showTab(id){
    document.querySelectorAll(".tab").forEach(t=>{
        t.classList.add("hidden");
    });
    document.getElementById(id).classList.remove("hidden");
}

/* ---------------- MATRIX CREATION ---------------- */

function createMatrix(){
    const size=parseInt(document.getElementById("size").value);
    const div=document.getElementById("matrixInput");
    div.innerHTML="";
    for(let i=0;i<size;i++){
        for(let j=0;j<size+1;j++){
            let input=document.createElement("input");
            input.type="number";
            input.value="0";
            input.id=`a${i}${j}`;
            div.appendChild(input);
        }
        div.appendChild(document.createElement("br"));
    }
}

if(document.getElementById("size")){
    createMatrix();
}

/* ---------------- AUTO DIAGONAL DOMINANCE ---------------- */

function makeDiagonallyDominant(A,B){
    let n=A.length;

    for(let i=0;i<n;i++){
        let maxRow=i;
        for(let k=i+1;k<n;k++){
            if(Math.abs(A[k][i])>Math.abs(A[maxRow][i])){
                maxRow=k;
            }
        }
        [A[i],A[maxRow]]=[A[maxRow],A[i]];
        [B[i],B[maxRow]]=[B[maxRow],B[i]];
    }
}

/* ---------------- EQUATION PARSER ---------------- */

function parseEquations(){

    const text=document.getElementById("equations").value.trim();
    if(!text) return null;

    const lines=text.split("\n");
    let variables=new Set();

    lines.forEach(l=>{
        let m=l.match(/[a-z]/gi);
        if(m) m.forEach(v=>variables.add(v));
    });

    let vars=Array.from(variables);
    let size=vars.length;

    let A=[],B=[];

    lines.forEach((line,i)=>{
        let parts=line.split("=");
        if(parts.length!==2) return null;

        B[i]=parseFloat(parts[1]);
        A[i]=[];

        vars.forEach(v=>{
            let r=new RegExp("([+-]?\\d*\\.?\\d*)\\s*"+v);
            let m=line.match(r);
            let c=0;
            if(m){
                if(m[1]===""||m[1]==="+") c=1;
                else if(m[1]==="-") c=-1;
                else c=parseFloat(m[1]);
            }
            A[i].push(c);
        });
    });

    return {A,B,size};
}

/* ---------------- SOLVER ---------------- */

async function solve(){

    let A=[],B=[],size;

    const eqText=document.getElementById("equations")?.value.trim();

    if(eqText){
        const parsed=parseEquations();
        if(!parsed) return alert("Invalid equation format.");
        A=parsed.A; B=parsed.B; size=parsed.size;
    } else {
        size=parseInt(document.getElementById("size").value);
        for(let i=0;i<size;i++){
            A[i]=[];
            for(let j=0;j<size;j++){
                let val=parseFloat(document.getElementById(`a${i}${j}`).value);
                if(isNaN(val)) return alert("Invalid matrix input.");
                A[i][j]=val;
            }
            B[i]=parseFloat(document.getElementById(`a${i}${size}`).value)||0;
        }
    }

    makeDiagonallyDominant(A,B);

    const tol=parseFloat(document.getElementById("tolerance").value);
    const maxIter=parseInt(document.getElementById("maxIter").value);

    let x=new Array(size).fill(0);
    let errors=[],residuals=[];
    stepsData=[];

    let converged=false;

    for(let iter=0;iter<maxIter;iter++){

        let xNew=[...x];

        for(let i=0;i<size;i++){

            if(A[i][i]===0){
                alert("Zero on diagonal. Cannot divide.");
                return;
            }

            let sum=B[i];

            for(let j=0;j<size;j++){
                if(j!==i) sum-=A[i][j]*xNew[j];
            }

            xNew[i]=sum/A[i][i];
        }

        let error=Math.max(...xNew.map((v,i)=>Math.abs(v-x[i])));
        let residual=Math.sqrt(
            A.map((row,i)=>row.reduce((s,val,j)=>s+val*xNew[j],0)-B[i])
            .reduce((s,val)=>s+val*val,0)
        );

        errors.push(error);
        residuals.push(residual);

        stepsData.push({
            iter:iter+1,
            values:[...xNew],
            error:error,
            residual:residual
        });

        x=xNew;

        if(error<tol){
            converged=true;
            break;
        }
    }

    displayResult(x);
    displaySteps();
    plotGraph("errorChart",errors,"Error");
    plotGraph("residualChart",residuals,"Residual");

    showConvergenceStatus(converged,errors);
    createIterationSlider();
}

/* ---------------- CONVERGENCE STATUS ---------------- */

function showConvergenceStatus(converged,errors){
    let div=document.getElementById("result");

    if(converged){
        div.innerHTML+="<br><br>✅ Converged Successfully";
    } else {
        div.innerHTML+="<br><br>⚠ Maximum iterations reached";
    }

    if(errors.length>10 && errors[errors.length-1]>errors[0]){
        div.innerHTML+="<br>🚨 Divergence detected";
    }
}

/* ---------------- DISPLAY ---------------- */

function displayResult(solution){
    let div=document.getElementById("result");
    div.innerHTML=solution.map((v,i)=>
        `x${i+1} = ${v.toFixed(6)}`
    ).join("<br>");
}

function displaySteps(){
    document.getElementById("steps").innerHTML=
        stepsData.map(s=>
            `Iter ${s.iter} | Error=${s.error.toFixed(6)} | Residual=${s.residual.toFixed(6)}`
        ).join("<br>");
}

/* ---------------- ITERATION SLIDER ---------------- */

function createIterationSlider(){
    let stepsDiv=document.getElementById("steps");
    if(!stepsData.length) return;

    let slider=document.createElement("input");
    slider.type="range";
    slider.min=1;
    slider.max=stepsData.length;
    slider.value=stepsData.length;

    slider.oninput=function(){
        let step=stepsData[this.value-1];
        document.getElementById("result").innerHTML=
            step.values.map((v,i)=>`x${i+1}=${v.toFixed(6)}`).join("<br>");
    };

    stepsDiv.prepend(slider);
}

/* ---------------- GRAPH ---------------- */

function plotGraph(canvasId,data,label){

    const canvas=document.getElementById(canvasId);
    if(!canvas) return;

    const ctx=canvas.getContext("2d");

    if(canvasId==="errorChart" && errorChart) errorChart.destroy();
    if(canvasId==="residualChart" && residualChart) residualChart.destroy();

    const chart=new Chart(ctx,{
        type:'line',
        data:{
            labels:data.map((_,i)=>i+1),
            datasets:[{
                label:label,
                data:data,
                borderColor:'#00ffff',
                borderWidth:2,
                tension:0.3
            }]
        }
    });

    if(canvasId==="errorChart") errorChart=chart;
    if(canvasId==="residualChart") residualChart=chart;
}