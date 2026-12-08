<?php
global $runnerTableSettings;
$runnerTableSettings[ GLOBAL_PAGES ] = array(
	'name' => '<global>',
	'type' => 5,
	'shortName' => '_global',
	'advancedSecurityType' => 0,
	'pagesByType' => array(
		'login' => array( 
			'login_News1' 
		),
		'menu' => array( 
			'menu_News1' 
		),
		'userinfo' => array( 
			'userinfo_News' 
		) 
	),
	'pageTypes' => array(
		'login_News1' => 'login',
		'menu_News1' => 'menu',
		'userinfo_News' => 'userinfo' 
	),
	'defaultPages' => array(
		'login' => 'login_News1',
		'menu' => 'menu_News1',
		'userinfo' => 'userinfo_News' 
	),
	'originalPagesByType' => array(
		'login' => array( 
			'login_News1' 
		),
		'menu' => array( 
			'menu_News1' 
		),
		'userinfo' => array( 
			'userinfo_News' 
		) 
	),
	'originalPageTypes' => array(
		'login_News1' => 'login',
		'menu_News1' => 'menu',
		'userinfo_News' => 'userinfo' 
	),
	'originalDefaultPages' => array(
		'login' => 'login_News1',
		'menu' => 'menu_News1',
		'userinfo' => 'userinfo_News' 
	),
	'hasJsEvents' => true 
);

global $runnerTableLabels;
if( mlang_getcurrentlang() === 'English' ) {
	$runnerTableLabels[ GLOBAL_PAGES ] = array(
	'pageTitles' => array(
		 
	) 
);
}
?>