$ErrorActionPreference='Stop'
$seeder=Join-Path $PSScriptRoot 'SeedDemoData.ps1'
. (Join-Path $PSScriptRoot 'CommunityDemoPlan.ps1')
. (Join-Path $PSScriptRoot 'OptimizerDemoPlan.ps1')
. (Join-Path $PSScriptRoot 'FeatureDemoPlan.ps1')
function Assert-True($Condition,[string]$Message){if(!$Condition){throw $Message}}
function Assert-Fails([scriptblock]$Action,[string]$Message){$failed=$false;try{&$Action|Out-Null}catch{$failed=$true};Assert-True $failed $Message}
function New-Id([int]$Number){'00000000-0000-4000-8000-'+$Number.ToString('000000000000')}

# Independent fixture: it is deliberately not derived from planner output.
$racers=@(
  [pscustomobject]@{id=New-Id 1;name='Sonic the Hedgehog'},
  [pscustomobject]@{id=New-Id 2;name='Amy Rose'},
  [pscustomobject]@{id=New-Id 3;name='Miles "Tails" Prower'},
  [pscustomobject]@{id=New-Id 4;name='Rouge the Bat'},
  [pscustomobject]@{id=New-Id 5;name='Joker'},
  [pscustomobject]@{id=New-Id 6;name='New Catalog Racer'}
)
$machines=@(
  [pscustomobject]@{id=New-Id 101;name='Speed One';racingType='SPEED'},
  [pscustomobject]@{id=New-Id 102;name='Speed Two';racingType='SPEED'},
  [pscustomobject]@{id=New-Id 103;name='Power One';racingType='POWER'},
  [pscustomobject]@{id=New-Id 104;name='Acceleration One';racingType='ACCELERATION'},
  [pscustomobject]@{id=New-Id 105;name='Handling One';racingType='HANDLING'},
  [pscustomobject]@{id=New-Id 201;name='Boost One';racingType='BOOST'},
  [pscustomobject]@{id=New-Id 202;name='Boost Two';racingType='BOOST'}
)
$parts=@();$partNumber=300
foreach($machine in $machines){
  $types=if($machine.racingType -eq 'BOOST'){@('FRONT','REAR')}else{@('FRONT','REAR','TIRE')}
  foreach($type in $types){$partNumber++;$parts+=[pscustomobject]@{id=New-Id $partNumber;type=$type;sourceMachineId=$machine.id;sourceMachineName=$machine.name;racingType=$machine.racingType}}
}
$gadgets=@(
  [pscustomobject]@{id=New-Id 401;name='Ring Engine';slotCost=1},
  [pscustomobject]@{id=New-Id 402;name='Boost Item Chance UP';slotCost=2},
  [pscustomobject]@{id=New-Id 403;name='Strong Finish';slotCost=3},
  [pscustomobject]@{id=New-Id 404;name='Unknown Cost';slotCost=$null}
)
$versions=@(
  [pscustomobject]@{id=New-Id 501;version='1.2.0';releasedAt='2025-12-03'},
  [pscustomobject]@{id=New-Id 504;version='1.10.0';releasedAt='2026-08-01'},
  [pscustomobject]@{id=New-Id 502;version='1.4.1';releasedAt='2026-06-23'},
  [pscustomobject]@{id=New-Id 503;version='1.3.1';releasedAt='2026-03-18'}
)
$catalog=[pscustomobject]@{racers=$racers;machines=$machines;parts=$parts;gadgets=$gadgets;versions=$versions}
$snapshot=Join-Path ([IO.Path]::GetTempPath()) "ringlab-demo-catalog-$([guid]::NewGuid()).json"
$catalog|ConvertTo-Json -Depth 10|Set-Content -LiteralPath $snapshot -Encoding utf8
try{
  function Invoke-RestMethod {throw 'Offline preview contacted the API'}
  $plan=&$seeder -Preview -CatalogSnapshotPath $snapshot
  $repeat=&$seeder -Preview -CatalogSnapshotPath $snapshot
  $different=&$seeder -Preview -CatalogSnapshotPath $snapshot -RandomSeed 7
  Assert-True (($plan|ConvertTo-Json -Depth 20 -Compress)-ceq($repeat|ConvertTo-Json -Depth 20 -Compress)) 'Same inputs were not deterministic'
  Assert-True (($plan|ConvertTo-Json -Depth 20 -Compress)-cne($different|ConvertTo-Json -Depth 20 -Compress)) 'Different seed did not vary output'
  Assert-True ($plan.users.Count -eq 100 -and $plan.builds.Count -eq 60) 'Wrong default population'
  Assert-True (@($plan.builds.owner|Sort-Object -Unique).Count -eq 20) 'Expected 20 authors'
  Assert-True (@($plan.builds|Where-Object version -eq '1.10.0').Count -eq 54) 'Newest version was not selected by release date'
  Assert-True (@($plan.builds|Where-Object version -ne '1.10.0').Count -eq 6) 'Older version allocation is not exactly 10%'
  Assert-True (@($plan.builds|Where-Object machineType -eq 'BOOST').Count -eq 12) 'Expected 12 Extreme Gear builds'
  $mainNames=@('Sonic the Hedgehog','Amy Rose','Miles "Tails" Prower');$guestNames=@('Joker')
  Assert-True (@($plan.builds|Where-Object racerName -in $mainNames).Count -eq 36) 'Expected 60% main-cast builds'
  Assert-True (@($plan.builds|Where-Object racerName -in $guestNames).Count -eq 6) 'Expected 10% guest builds'
  Assert-True (@($plan.builds|Where-Object {$_.racerName -notin $mainNames -and $_.racerName -notin $guestNames}).Count -eq 18) 'Expected 30% other-Sonic builds'
  Assert-True (@($plan.builds|Where-Object {$_.machineType -eq 'BOOST' -and $_.tirePartId}).Count -eq 0) 'Board received a tire'
  Assert-True (@($plan.builds|Where-Object {$_.machineType -ne 'BOOST' -and !$_.tirePartId}).Count -eq 0) 'Standard build lacks a tire'
  Assert-True (@($plan.builds|Where-Object {$_.machineType -eq 'BOOST' -and $_.description -match '(?i)tire'}).Count -eq 0) 'Board text mentions tires'
  Assert-True (@($plan.builds|Where-Object {$_.stock -and $_.description -match '(?i)mixed'}).Count -eq 0) 'Stock text says mixed'
  Assert-True (@($plan.builds|Where-Object remixedFromKey).Count -gt 0) 'No real remix provenance'
  $featured=@($plan.builds|Where-Object key -eq 'sonic-speed')[0]
  Assert-True ($featured.racerName -ceq 'Sonic the Hedgehog') 'Featured build must use Sonic'
  Assert-True ($featured.gameVersionId -eq $plan.newestVersion.id) 'Featured build must use newest patch'
  $featuredVotes=@($plan.votes|Where-Object build -eq $featured.key)
  Assert-True ($featuredVotes.Count -eq 65 -and @($featuredVotes|Where-Object value -ne 1).Count -eq 0) 'Featured demo reception must be 65 positive fixture votes'
  Assert-True (@($featuredVotes.user|Sort-Object -Unique).Count -eq 65) 'Featured fixture repeats voters'
  Assert-True (@($featuredVotes|Where-Object user -eq $featured.owner).Count -eq 0) 'Featured fixture self-votes'
  $wilson=@($plan.builds|Where-Object fixtureKind -eq 'WILSON')
  $commentDemos=@($plan.builds|Where-Object fixtureKind -eq 'COMMENT')
  Assert-True ($wilson.Count -eq 19) 'Expected 19 controlled ranking fixtures'
  Assert-True ($commentDemos.Count -eq 6) 'Expected 6 comment pagination fixtures'
  Assert-True (@($wilson|Where-Object {$_.title -cnotmatch '^\[Demo · Ranking\] '}).Count -eq 0) 'Ranking fixture lacks a controlled title prefix'
  Assert-True (@($commentDemos|Where-Object {$_.title -cnotmatch '^\[Demo · Comments\] '}).Count -eq 0) 'Comment fixture lacks the exact title prefix'
  Assert-True (@($plan.builds|Where-Object {$_.title -clike '[[]Pagination Demo[]]*'}).Count -eq 0) 'Current fixture still uses the Pagination Demo prefix'
  Assert-True (@($plan.builds|Where-Object {$_.title -clike '[[]DEMO[]]*'}).Count -eq 0) 'Legacy generic prefix remains'
  Assert-True (@($plan.builds|Where-Object {$_.title -like '*demo*'}).Count -eq 25) 'Demo title search does not find all controlled fixtures'
  Assert-True (@($plan.builds|Where-Object {$_.title -like '*ranking*'}).Count -eq 19) 'Ranking title search does not find all ranking fixtures'
  Assert-True (@($plan.builds|Where-Object {$_.title -like '*patch*'}).Count -eq 2) 'Patch title search does not find the controlled pair'
  Assert-True (@($plan.builds|Where-Object {($_.title+' '+$_.description) -match '(?i)rlqa-|controlled ranking case'}).Count -eq 0) 'Internal fixture codes leaked into visible build text'
  Assert-True (@($wilson.title|Select-Object -Unique).Count -eq 19) 'Ranking demos need distinct readable titles'
  Assert-True (($plan.builds|Where-Object key -eq 'community-shadow-2').title -eq '[Demo · Ranking] Same score, unanimous approval') 'The unanimous-feedback demo lost its readable name'
  $n01=@($plan.builds|Where-Object key -eq 'community-amy-1')[0];$n02=@($plan.builds|Where-Object key -eq 'community-amy-2')[0];$n03=@($plan.builds|Where-Object key -eq 'community-amy-3')[0]
  Assert-True ($n01.gameVersionId -eq $n02.gameVersionId -and $n02.gameVersionId -eq $n03.gameVersionId -and $n01.caseTime -eq $n02.caseTime -and $n02.caseTime -eq $n03.caseTime) 'Negative evidence group does not hold patch and timestamp equal'
  $p01=@($plan.builds|Where-Object key -eq 'community-tails-1')[0];$p02=@($plan.builds|Where-Object key -eq 'community-tails-2')[0]
  Assert-True ([datetime]$p01.releasedAt -gt [datetime]$p02.releasedAt -and $p01.caseTime -eq $p02.caseTime) 'Patch group does not isolate chronology'
  $t01=@($plan.builds|Where-Object key -eq 'community-shadow-1')[0];$t02=@($plan.builds|Where-Object key -eq 'community-shadow-3')[0]
  Assert-True ($t01.gameVersionId -eq $t02.gameVersionId -and [datetime]$t01.caseTime -lt [datetime]$t02.caseTime) 'Timestamp group does not isolate creation time'
  $d01=@($plan.builds|Where-Object key -eq 'community-sonic-1')[0];$d02=@($plan.builds|Where-Object key -eq 'community-sonic-2')[0]
  Assert-True ($d01.gameVersionId -eq $d02.gameVersionId -and $d01.caseTime -eq $d02.caseTime) 'ID group does not hold patch and timestamp equal'
  Assert-True (@($plan.builds|Where-Object {$_.title -like '*comment*'}).Count -eq 6) 'Comment title search does not find exactly 6 fixtures'
  Assert-True ($featured.fixtureKind -eq $null -and $featured.title -notmatch '(?i)demo') 'Featured Sonic build was renamed as a demo fixture'
  foreach($build in $wilson){
    $fixtureVotes=@($plan.votes|Where-Object build -eq $build.key)
    Assert-True (@($fixtureVotes|Where-Object value -eq 1).Count -eq $build.targetUpvotes) "Wrong planned upvotes: $($build.key)"
    Assert-True (@($fixtureVotes|Where-Object value -eq -1).Count -eq $build.targetDownvotes) "Wrong planned downvotes: $($build.key)"
    if($build.title -match '(\d+)↑ (\d+)↓'){
      Assert-True ([int]$Matches[1] -eq $build.targetUpvotes -and [int]$Matches[2] -eq $build.targetDownvotes) "Wilson title counts disagree with the plan: $($build.key)"
    }
  }
  foreach($build in $commentDemos){
    Assert-True (@($plan.comments|Where-Object build -eq $build.key).Count -eq $build.targetComments) "Wrong planned comment total: $($build.key)"
    Assert-True ($build.title -match "[[]Demo · Comments[]] $($build.targetComments) comments") "Comment title count disagrees with the plan: $($build.key)"
  }
  Assert-True (@($repeat.builds|Where-Object fixtureKind).Count -eq 25) 'Deterministic rerun duplicated or dropped controlled fixtures'
  $expandedCatalog=$catalog.PSObject.Copy()
  $expandedCatalog|Add-Member NoteProperty maps @(
    [pscustomobject]@{id=New-Id 601;name='E-Stadium';catalogOrder=1},
    [pscustomobject]@{id=New-Id 602;name='Rainbow Garden';catalogOrder=2},
    [pscustomobject]@{id=New-Id 603;name='Sky Road';catalogOrder=3})
  $expanded=Get-CommunityDemoPlan $expandedCatalog -BuildCount 240 -ExpandedCommunity
  Assert-True ($expanded.users.Count -eq 160 -and $expanded.builds.Count -eq 240) 'Expanded population was not generated'
  Assert-True (@($expanded.builds.owner|Sort-Object -Unique).Count -eq 40) 'Expanded community must have 40 authors'
  foreach($featuredKey in @('sonic-speed','community-blaze-1','community-metalhead-1')){
    $entry=@($expanded.builds|Where-Object key -eq $featuredKey)[0]
    Assert-True ($entry.recommendedMapIds.Count -gt 0 -and $entry.title -like '[[]Demo · Ranking[]]*') 'Featured build lacks maps or its demo label'
    Assert-True (@($expanded.votes|Where-Object {$_.build -eq $featuredKey -and $_.value -eq 1}).Count -ge 62) 'Featured votes missing'
  }
  Assert-True (@($expanded.builds|Where-Object {$_.recommendedMapIds.Count -eq 0}).Count -gt 0) 'Expanded plan lacks All maps cases'
  Assert-True (@($expanded.builds|Where-Object {$_.recommendedMapIds.Count -gt 1}).Count -gt 0) 'Expanded plan lacks multi-map cases'
  foreach($entry in $expanded.builds){
    Assert-True (@($entry.recommendedMapIds|Where-Object {$_ -notin $expandedCatalog.maps.id}).Count -eq 0) 'Unverified map ID generated'
    Assert-True ($entry.recommendedMapIds.Count -eq @($entry.recommendedMapIds|Sort-Object -Unique).Count) 'Duplicate maps generated'
  }
  $ordinaryBuilds=@($expanded.builds|Where-Object title -notmatch '^\[Demo · ')
  Assert-True ($ordinaryBuilds.Count -gt 150) 'Most community builds should have ordinary player titles'
  Assert-True (@($ordinaryBuilds|Where-Object description -match 'Demo focus:|Verified passive arithmetic|fictional author recommendations|rlqa-').Count -eq 0) 'QA prose leaked into ordinary community descriptions'
  foreach($racer in $racers){
    $entries=@($expanded.builds|Where-Object racerId -eq $racer.id)
    Assert-True ($entries.Count -ge 3) 'A catalog racer lacks multiple demo builds'
    Assert-True (@($entries.machineType|Sort-Object -Unique).Count -ge 2) 'A racer lacks varied machine types'
  }
  $passiveCatalog=$expandedCatalog | ConvertTo-Json -Depth 15 | ConvertFrom-Json
  $passiveCatalog.versions=@($versions|Where-Object version -ne '1.10.0')
  foreach($racer in $passiveCatalog.racers){$racer|Add-Member NoteProperty racingType 'BOOST'}
  $nextId=700
  foreach($typeName in @('Speed','Acceleration','Handling','Power','Boost')){
    foreach($suffix in @('Tuner 1','Tuner 2','Machine Kit','Character Kit')){
      $nextId++;$passiveCatalog.gadgets+=[pscustomobject]@{id=New-Id $nextId;name="$typeName $suffix";slotCost=if($suffix -like 'Tuner*'){1}else{3}}
    }
  }
  foreach($name in @('Drift Charge Kit','Panel Combo Kit','Double Down','Quick Starter','Ring Evolution')){
    $nextId++;$passiveCatalog.gadgets+=[pscustomobject]@{id=New-Id $nextId;name=$name;slotCost=if($name -in @('Quick Starter','Ring Evolution')){1}else{3}}
  }
  $passivePlan=Get-CommunityDemoPlan $passiveCatalog -BuildCount 240 -ExpandedCommunity
  Assert-True (@($passivePlan.builds|Where-Object {$_.title -match '(?:\band\s*|^Testing\s*)$'}).Count -eq 0) 'An empty gadget plate left an unfinished title'
  foreach($label in @('Verified Stacking','Racer Kit','Passive Handling','Tuner Penalty','Machine Kit','Passive and Conditional','Stat Tradeoff','Conditional Effects','Base Stats')){
    Assert-True (@($passivePlan.builds|Where-Object description -like "*Demo focus: $label.*").Count -gt 0) "Missing $label examples"
  }
  foreach($entry in $passivePlan.builds){
    Assert-True (Test-GadgetPlateFit @($passiveCatalog.gadgets|Where-Object id -in $entry.gadgetIds|ForEach-Object slotCost)) 'Passive example violates Gadget Plate rules'
    if($entry.description -like '*Demo focus: Racer Kit.*'){Assert-True ($entry.gadgetNames -contains 'Boost Character Kit') 'Character kit uses machine type instead of racer type'}
    if($entry.gadgetIds.Count -eq 0){Assert-True ($entry.description -notmatch 'Demo focus: (?!Base Stats)') 'Empty plate claims a passive gadget scenario'}
  }
  foreach($build in $plan.builds){
    $front=@($parts|Where-Object id -eq $build.frontPartId)[0]
    $rear=@($parts|Where-Object id -eq $build.rearPartId)[0]
    Assert-True ($front.racingType -eq $rear.racingType) "Mixed families: $($build.key)"
    Assert-True ($build.legacyTitle) "Missing legacy lookup: $($build.key)"
    Assert-True ($build.title -ne $build.legacyTitle) 'Generated title still uses presentation/legacy wording'
  }
  Assert-True (@($plan.builds|ForEach-Object{$_.gadgetIds -join ','}|Sort-Object -Unique).Count -gt 2) 'All builds repeat a single gadget loadout'
  foreach($build in $plan.builds){Assert-True (Test-GadgetPlateFit @($build.gadgetIds|ForEach-Object{$id=$_;($gadgets|Where-Object id -eq $id).slotCost})) "Invalid gadget layout: $($build.key)"}
  Assert-True (!(Test-GadgetPlateFit @(2,2,2))) 'Invalid 2+2+2 plate was accepted'
  Assert-True ((Get-DemoRefreshDecision '' '' 'new') -eq 'add') 'Missing fixture was not added'
  Assert-True ((Get-DemoRefreshDecision 'legacy' '' 'new' -LegacyIdentityFound) -eq 'conflict') 'Legacy record without trusted state was overwritten'
  Assert-True ((Get-DemoRefreshDecision 'manual-edit' 'old' 'new') -eq 'conflict') 'Manual edit was overwritten'
  Assert-True ((Get-DemoRefreshDecision 'old' 'old' 'new') -eq 'update') 'Unchanged managed record was not refreshable'
  Assert-True ((Get-DemoRefreshDecision 'same' 'same' 'same') -eq 'retain') 'Idempotent rerun was not retained'
  $renamed=$plan.builds[0].PSObject.Copy();$renamed.title='A renamed generated title'
  Assert-True ($renamed.key -eq $plan.builds[0].key) 'Title change altered stable fixture identity'
  Assert-Fails {&$seeder -BaseUrl 'https://example.com' -Preview -CatalogSnapshotPath $snapshot} 'Remote target accepted'
  Assert-Fails {&$seeder -Preview -CatalogSnapshotPath $snapshot -SetRankingTimestamps} 'Timestamp override accepted without refresh'

  $definition=Get-Content -Raw (Join-Path $PSScriptRoot 'optimizer-miku-balanced-v1.json')|ConvertFrom-Json
  $optimizerCatalog=[pscustomobject]@{
    racers=@([pscustomobject]@{id=$definition.racerId;name='Hatsune Miku'})
    versions=@([pscustomobject]@{id=$definition.gameVersionId;version='1.4.1';releasedAt='2026-06-23'})
    machines=@([pscustomobject]@{id=New-Id 901;name='Test Boost source';racingType='BOOST'})
    parts=@([pscustomobject]@{id=$definition.frontPartId;type='FRONT';sourceMachineId=New-Id 901;racingType='BOOST'},
      [pscustomobject]@{id=$definition.rearPartId;type='REAR';sourceMachineId=New-Id 901;racingType='BOOST'})
    gadgets=@($definition.gadgetIds|ForEach-Object{[pscustomobject]@{id=$_;slotCost=1}});maps=@()
  }
  $optimizerPath="$snapshot-optimizer"
  try {
    $optimizerCatalog|ConvertTo-Json -Depth 10|Set-Content -LiteralPath $optimizerPath
    $optimizer=&$seeder -OptimizerDemoOnly -Preview -CatalogSnapshotPath $optimizerPath
    $optimizerAgain=&$seeder -OptimizerDemoOnly -Preview -CatalogSnapshotPath $optimizerPath
    Assert-True (($optimizer|ConvertTo-Json -Depth 20 -Compress)-ceq($optimizerAgain|ConvertTo-Json -Depth 20 -Compress)) 'Optimizer fixture was not frozen'
    Assert-True ($optimizer.builds.Count -eq 1 -and $optimizer.users.Count -eq 1 -and !$optimizer.votes.Count -and !$optimizer.comments.Count) 'Optimizer scope expanded'
    Assert-True ($optimizer.builds[0].key -ceq 'optimizer-miku-balanced-v1') 'Optimizer identity changed'
    $featureCatalog=$optimizerCatalog|ConvertTo-Json -Depth 15|ConvertFrom-Json
    $featureCatalog.racers+=@([pscustomobject]@{id=New-Id 902;name='Amy Rose'})
    $featureCatalog.machines+=@([pscustomobject]@{id=New-Id 903;name='Speed source';racingType='SPEED'})
    $counter=910
    foreach($type in @('FRONT','REAR','TIRE')){
      $counter++;$featureCatalog.parts+=@([pscustomobject]@{id=New-Id $counter;type=$type;sourceMachineId=New-Id 903;racingType='SPEED'})
    }
    foreach($number in @(45,48,15,17,18,2,4,7)){
      $featureCatalog.gadgets+=@([pscustomobject]@{id=('70000000-0000-4000-8000-'+$number.ToString('000000000000'));slotCost=if($number -in @(48,15,17,18)){3}else{1}})
    }
    $featureCatalog.gadgets+=@([pscustomobject]@{id='5a000a58-7d7a-581c-80e3-6ae8661215b7';slotCost=1})
    function New-FeatureBase { [pscustomobject]@{users=@();builds=@();votes=@();comments=@()} }
    $features=Add-CurrentFeatureDemos (New-FeatureBase) $featureCatalog
    $again=Add-CurrentFeatureDemos (New-FeatureBase) $featureCatalog
    Assert-True (($features|ConvertTo-Json -Depth 20 -Compress) -ceq ($again|ConvertTo-Json -Depth 20 -Compress)) 'Feature planning is not deterministic'
    Assert-True ($features.builds.Count -eq 11 -and $features.users.Count -eq 1) 'Feature scope changed'
    Assert-True (@($features.builds|Where-Object fixtureKind -eq 'SCENARIO').Count -eq 8) 'Scenario examples missing'
    Assert-True (!$features.votes.Count -and !$features.comments.Count) 'Teaching fixtures were promoted with engagement'
    foreach($entry in $features.builds){
      Assert-True ($entry.title -match '^\[Demo · (Scenario|Recommendation|Ownership)\] ') 'Teaching fixture lost its searchable label'
      Assert-True ($entry.gameVersionId -eq $definition.gameVersionId) 'Scenario example uses an unverified patch'
      Assert-True (!$entry.PSObject.Properties['scenario']) 'Ephemeral scenario settings were stored on a build'
      Assert-True (Test-GadgetPlateFit @($featureCatalog.gadgets|Where-Object id -in $entry.gadgetIds|ForEach-Object slotCost)) 'Illegal feature plate'
    }
    $locks=$features.builds|Where-Object key -eq 'feature-locks-v1'
    $combined=$features.builds|Where-Object key -eq 'feature-quick-v1'
    Assert-True ($combined.title -eq '[Demo · Scenario] Quick Starter + Sea Dog' -and $combined.gadgetIds.Count -eq 2) 'Combined scenario fixture missing'
    Assert-True ((Get-ControlledDemoTitle 'Ordinary weekend setup') -eq 'Ordinary weekend setup') 'Ordinary community title changed'
    Assert-True ((Get-ControlledDemoTitle '[Demo · Scenario] Quick Starter + Sea Dog') -eq '[Demo · Scenario] Quick Starter + Sea Dog') 'Normalization is not idempotent'
    Assert-True ((Get-ControlledDemoTitle '[Wilson Demo] Strong approval') -eq '[Demo · Ranking] Strong approval') 'Legacy ranking mapping failed'
    Assert-True ((Get-ControlledDemoTitle '[Pagination Demo] 21 comments') -eq '[Demo · Comments] 21 comments') 'Legacy pagination mapping failed'
    Assert-True ($locks.gadgetIds.Count -eq 2 -and $locks.tirePartId) 'Combined locks example lacks multiple gadgets or legal parts'
    $featureCatalog.gadgets=@($featureCatalog.gadgets|Where-Object id -ne '5a000a58-7d7a-581c-80e3-6ae8661215b7')
    Assert-Fails {Add-CurrentFeatureDemos (New-FeatureBase) $featureCatalog} 'Missing reviewed gadget was replaced silently'
    Assert-Fails {&$seeder -CurrentFeatures -Refresh -Preview -CatalogSnapshotPath $snapshot} 'Current features allowed destructive refresh scope'
    Assert-Fails {&$seeder -CurrentFeatures -OptimizerDemoOnly -Preview -CatalogSnapshotPath $snapshot} 'Conflicting plan modes accepted'
    foreach($flag in @('Refresh','ProfessorDemoOnly','PromoteFeatured','ExpandedCommunity','SetRankingTimestamps')) {
      $options=@{OptimizerDemoOnly=$true;Preview=$true;CatalogSnapshotPath=$optimizerPath};$options[$flag]=$true
      Assert-Fails {&$seeder @options} "Optimizer accepted broad flag $flag"
    }
    $optimizerCatalog.racers[0].name='Invented Miku'
    $optimizerCatalog|ConvertTo-Json -Depth 10|Set-Content -LiteralPath $optimizerPath
    Assert-Fails {&$seeder -OptimizerDemoOnly -Preview -CatalogSnapshotPath $optimizerPath} 'Optimizer accepted a noncanonical racer'
  } finally { Remove-Item -LiteralPath $optimizerPath -ErrorAction SilentlyContinue }

  $broken=$catalog|ConvertTo-Json -Depth 10|ConvertFrom-Json
  $broken.machines=@($broken.machines|Where-Object racingType -ne 'BOOST')
  $broken.parts=@($broken.parts|Where-Object racingType -ne 'BOOST')
  $brokenPath="$snapshot-broken";$broken|ConvertTo-Json -Depth 10|Set-Content $brokenPath
  Assert-Fails {&$seeder -Preview -CatalogSnapshotPath $brokenPath} 'Missing Extreme Gear catalog accepted'
  $badFamily=$catalog|ConvertTo-Json -Depth 10|ConvertFrom-Json
  foreach($part in $badFamily.parts|Where-Object type -eq 'REAR'){$part.racingType='INVALID'}
  $badFamily|ConvertTo-Json -Depth 10|Set-Content $brokenPath
  Assert-Fails {&$seeder -Preview -CatalogSnapshotPath $brokenPath} 'Invalid cross-family parts passed full plan validation'
  $missingStats=$catalog|ConvertTo-Json -Depth 10|ConvertFrom-Json
  $missingStats|Add-Member NoteProperty stats @{}
  foreach($version in $versions){$missingStats.stats[$version.id]=[pscustomobject]@{racers=[pscustomobject]@{};machineParts=[pscustomobject]@{}}}
  $missingStats|ConvertTo-Json -Depth 10|Set-Content $brokenPath
  Assert-Fails {&$seeder -Preview -CatalogSnapshotPath $brokenPath} 'Missing stats were silently treated as usable numbers'
  Remove-Item -LiteralPath $brokenPath
}finally{Remove-Item -LiteralPath $snapshot -ErrorAction SilentlyContinue}
Write-Host 'PASS: deterministic community planning, 19 ranking demos, 6 comment demos, case search, patch and timestamp isolation, Standard/Board rules, remix provenance, plate validation, offline safety, and unsafe-target refusal.'
