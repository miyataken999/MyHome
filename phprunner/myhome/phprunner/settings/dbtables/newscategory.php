<?php
global $runnerDbTableInfo;
$runnerDbTableInfo['newscategory'] = array(
	'type' => 0,
	'foreignKeys' => array( 
		 
	),
	'fields' => array( 
		array(
			'name' => 'CategoryID',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '',
			'autoinc' => true 
		),
		array(
			'name' => 'CategoryName',
			'type' => 202,
			'typeName' => 'TEXT(30)',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		) 
	),
	'primaryKeys' => array( 
		'CategoryID' 
	),
	'uniqueFields' => array( 
		 
	),
	'name' => 'newscategory',
	'schema' => '' 
);
?>