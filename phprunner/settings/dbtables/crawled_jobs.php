<?php
global $runnerDbTableInfo;
$runnerDbTableInfo['crawled_jobs'] = array(
	'type' => 0,
	'foreignKeys' => array( 
		 
	),
	'fields' => array( 
		array(
			'name' => 'job_id',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'app_id',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'source_site',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'title',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'job_url',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'budget_jpy',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => true,
			'defaultValueSQL' => '0',
			'defaultValue' => '0' 
		),
		array(
			'name' => 'applicants_count',
			'type' => 3,
			'typeName' => 'INTEGER',
			'nullable' => true,
			'defaultValueSQL' => '0',
			'defaultValue' => '0' 
		),
		array(
			'name' => 'tech_tags',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'eq_risk_level',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => '\'safe\'',
			'defaultValue' => 'safe' 
		),
		array(
			'name' => 'colab_win_score',
			'type' => 5,
			'typeName' => 'REAL',
			'nullable' => true,
			'defaultValueSQL' => '0.0',
			'defaultValue' => '0.0' 
		),
		array(
			'name' => 'bpms_status',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => '\'01_収集済\'',
			'defaultValue' => '01_収集済' 
		),
		array(
			'name' => 'memo',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => true,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		),
		array(
			'name' => 'created_at',
			'type' => 202,
			'typeName' => 'TEXT',
			'nullable' => false,
			'defaultValueSQL' => null,
			'defaultValue' => '' 
		) 
	),
	'primaryKeys' => array( 
		'job_id' 
	),
	'uniqueFields' => array( 
		 
	),
	'name' => 'crawled_jobs',
	'schema' => '' 
);
?>