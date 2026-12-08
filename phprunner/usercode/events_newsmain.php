<?php
class eventclass_newsmain  extends TableEventsBase {
	
	function init() {
		$this->events = array(
	'BeforeShowList' => true,
	'BeforeShowView' => true,
	'BeforeProcessList' => true,
	'BeforeProcessRowList' => true,
	'OnPageLoad' => true,
	'BeforeMoveNextList' => true 
);
		$this->fieldValues = array(
	'filterLimit' => array(
		 
	),
	'mapIcon' => array(
		 
	),
	'viewCustom' => array(
		'Title' => array(
			'list' => true,
			'print' => true,
			'export' => true 
		),
		'news_image' => array(
			'list' => true,
			'print' => true,
			'export' => true 
		) 
	),
	'lookupWhere' => array(
		 
	),
	'viewFileText' => array(
		 
	),
	'defaultValue' => array(
		 
	),
	'autoUpdateValue' => array(
		 
	),
	'uploadFolder' => array(
		 
	),
	'viewPluginInit' => array(
		 
	),
	'editPluginInit' => array(
		 
	) 
);
			}
		function BeforeShowList( &$xt, &$templatefile, $pageObject ) {
		//**********  Custom code  ************
// put your custom code here

$_SESSION["Latest"] = date("l, d F, Y");

$stylename = "newsmain list";
if (Security::isLoggedIn())
	$stylename.=" LoggedIn";
if($_SESSION["rowcount"] < 5){
	$stylename.=" less5";
}
$xt->assign("stylename",$stylename);


$twoFactorSettings =getSecurityOption( "twoFactorSettings" );
$pagetitle = $twoFactorSettings["projectName"];
$find = array();
preg_match_all("/\(Category~equals~(.+)\)/U",postvalue("f"),$find);
if(count($find[1]) > 0 && isset($find[1][0]))
{
	$pagetitle.=" -> ".$find[1][0];
}
$xt->assign("pagetitle",$pagetitle);
		;
		
	}

	function BeforeShowView( &$xt, &$templatefile, &$values, $pageObject ) {
		$_SESSION["EventsName"]=$values["Title"];
$_SESSION["Body"]="You have been notified about \"" . $_SESSION["EventsName"] . "\" on " . format_longdate(db2time(now())) . "\n\n\n";
$_SESSION["Body"].="To see more details about this news follow the link below:" . "\n";
$keys = $pageObject->keys;
$_SESSION["Body"].=projectUrl().GetTableLink("clmain","view","editid1=".$keys["id"]) . "\n\n";
$_SESSION["Body"].="Thanks";

$stylename = "newsmain view";
if (Security::isLoggedIn())
	$stylename.=" LoggedIn";
$xt->assign("stylename",$stylename);



$xt->assign( "breadcrumbs", true );
$xt->assign( "breadcrumb", true );
$xt->assign("crumb_home_link",GetTableLink("newsmain","list"));
$breadcrumb = array();
$breadcrumb[] = array("crumb_attrs" => "href='".GetTableLink("newsmain","list")."?f=(Category~equals~".rawurlencode($values["Category"]).")'", "crumb_title_link" => true,"crumb_title" => $values["Category"]);
$breadcrumb[] = array("crumb_attrs" => "", "crumb_title_span" => true,"crumb_title" => $values["Title"]);
$xt->assign_loopsection("crumb", $breadcrumb);


$xt->assign("pagetitle",$values["Title"]);
		;
		
	}

	function BeforeProcessList( $pageObject ) {
		$_SESSION["rowcount"] = 0;
		;
		
	}

	function BeforeProcessRowList( &$data, $pageObject ) {
		$_SESSION["rowcount"]++;
return true;
		;
		return true;
	}

	function BeforeMoveNextList( &$data, &$row, &$record, $recordId, $pageObject ) {
		$row["rowattrs"].=$row["rowattrs"]." data-dbid=".$data["id"];
		;
		
	}
	public function custom_Title_vflist( $value, $data ) {
	$value = "<A href='newsmain_view.php?editid1=".$data["id"]."'>".$value."</a>";;
return $value;
}

public function custom_Title_vfprint( $value, $data ) {
	$value = "<A href='newsmain_view.php?editid1=".$data["id"]."'>".$value."</a>";;
return $value;
}

public function custom_Title_vfexport( $value, $data ) {
	$value = "<A href='newsmain_view.php?editid1=".$data["id"]."'>".$value."</a>";;
return $value;
}

public function custom_news_image_vflist( $value, $data ) {
	$img = my_json_decode($data["news_image"]);  
$value = "<span style='background-image:url(".$img[0]["name"].")' class='list_image'></span>";;
return $value;
}

public function custom_news_image_vfprint( $value, $data ) {
	$img = my_json_decode($data["news_image"]);  
$value = "<span style='background-image:url(".$img[0]["name"].")' class='list_image'></span>";;
return $value;
}

public function custom_news_image_vfexport( $value, $data ) {
	$img = my_json_decode($data["news_image"]);  
$value = "<span style='background-image:url(".$img[0]["name"].")' class='list_image'></span>";;
return $value;
}	

}


?>