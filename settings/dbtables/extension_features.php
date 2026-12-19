<?php
global $runnerDbTableInfo;
$runnerDbTableInfo['extension_features'] = array(
	'type' => 0,
	'foreignKeys' => array( 
		 
	),
	'fields' => array( 
		array(
			'name' => 'id',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '',
			'autoinc' => true 
		),
		array(
			'name' => 'feature_id',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'major_category',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'minor_category',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'feature_name',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'edition',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => '\'公開版\'',
			'defaultValue' => '公開版' 
		),
		array(
			'name' => 'description',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'ui_entry',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'tech_stack',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'doc_url',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'mermaid_sample',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'is_active',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => false,
			'defaultValueSQL' => '1',
			'defaultValue' => '1' 
		),
		array(
			'name' => 'updated_at',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => 'datetime(\'now\', \'localtime\')',
			'defaultValue' => '' 
		) 
	),
	'primaryKeys' => array( 
		'id' 
	),
	'uniqueFields' => array( 
		 
	),
	'name' => 'extension_features',
	'schema' => '' 
);
?>