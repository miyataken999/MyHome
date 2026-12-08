<?php
global $runnerDbTableInfo;
$runnerDbTableInfo['newsusers'] = array(
	'type' => 0,
	'foreignKeys' => array( 
		 
	),
	'fields' => array( 
		array(
			'name' => 'id',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '',
			'autoinc' => true 
		),
		array(
			'name' => 'username',
			'type' => 202,
			'typeName' => 'TEXT(50)',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'password',
			'type' => 202,
			'typeName' => 'TEXT(50)',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'email',
			'type' => 202,
			'typeName' => 'TEXT(50)',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'group',
			'type' => 202,
			'typeName' => 'TEXT(50)',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		) 
	),
	'primaryKeys' => array( 
		'id' 
	),
	'uniqueFields' => array( 
		 
	),
	'name' => 'newsusers',
	'schema' => '' 
);
?>