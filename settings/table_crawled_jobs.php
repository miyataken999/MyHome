<?php
global $runnerTableSettings;
$runnerTableSettings['crawled_jobs'] = array(
	'name' => 'crawled_jobs',
	'shortName' => 'crawled_jobs',
	'pagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'edit' => array( 
			'edit' 
		),
		'view' => array( 
			'view' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'pageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'defaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'afterEditDetails' => 'crawled_jobs',
	'afterAddDetail' => 'crawled_jobs',
	'detailsBadgeColor' => '7b68ee',
	'sql' => 'SELECT
	job_id,
	app_id,
	source_site,
	title,
	job_url,
	budget_jpy,
	applicants_count,
	tech_tags,
	eq_risk_level,
	colab_win_score,
	bpms_status,
	"memo",
	created_at
FROM
	crawled_jobs',
	'keyFields' => array( 
		'job_id' 
	),
	'deviceHideFields' => array(
		'1' => array( 
			 
		),
		'5' => array( 
			 
		) 
	),
	'fields' => array(
		'job_id' => array(
			'name' => 'job_id',
			'goodName' => 'job_id',
			'strField' => 'job_id',
			'index' => 1,
			'type' => 202,
			'sqlExpression' => 'job_id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'app_id' => array(
			'name' => 'app_id',
			'goodName' => 'app_id',
			'strField' => 'app_id',
			'index' => 2,
			'type' => 202,
			'sqlExpression' => 'app_id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'source_site' => array(
			'name' => 'source_site',
			'goodName' => 'source_site',
			'strField' => 'source_site',
			'index' => 3,
			'type' => 202,
			'sqlExpression' => 'source_site',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'title' => array(
			'name' => 'title',
			'goodName' => 'title',
			'strField' => 'title',
			'index' => 4,
			'type' => 202,
			'sqlExpression' => 'title',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'job_url' => array(
			'name' => 'job_url',
			'goodName' => 'job_url',
			'strField' => 'job_url',
			'index' => 5,
			'type' => 202,
			'sqlExpression' => 'job_url',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'budget_jpy' => array(
			'name' => 'budget_jpy',
			'goodName' => 'budget_jpy',
			'strField' => 'budget_jpy',
			'index' => 6,
			'type' => 3,
			'sqlExpression' => 'budget_jpy',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'applicants_count' => array(
			'name' => 'applicants_count',
			'goodName' => 'applicants_count',
			'strField' => 'applicants_count',
			'index' => 7,
			'type' => 3,
			'sqlExpression' => 'applicants_count',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'tech_tags' => array(
			'name' => 'tech_tags',
			'goodName' => 'tech_tags',
			'strField' => 'tech_tags',
			'index' => 8,
			'type' => 202,
			'sqlExpression' => 'tech_tags',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'eq_risk_level' => array(
			'name' => 'eq_risk_level',
			'goodName' => 'eq_risk_level',
			'strField' => 'eq_risk_level',
			'index' => 9,
			'type' => 202,
			'sqlExpression' => 'eq_risk_level',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'colab_win_score' => array(
			'name' => 'colab_win_score',
			'goodName' => 'colab_win_score',
			'strField' => 'colab_win_score',
			'index' => 10,
			'type' => 5,
			'sqlExpression' => 'colab_win_score',
			'viewFormats' => array(
				'view' => array(
					'format' => 'Number' 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'bpms_status' => array(
			'name' => 'bpms_status',
			'goodName' => 'bpms_status',
			'strField' => 'bpms_status',
			'index' => 11,
			'type' => 202,
			'sqlExpression' => 'bpms_status',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'memo' => array(
			'name' => 'memo',
			'goodName' => 'memo',
			'strField' => 'memo',
			'index' => 12,
			'type' => 202,
			'sqlExpression' => '"memo"',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		),
		'created_at' => array(
			'name' => 'created_at',
			'goodName' => 'created_at',
			'strField' => 'created_at',
			'index' => 13,
			'type' => 202,
			'sqlExpression' => 'created_at',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'crawled_jobs' 
		) 
	),
	'query' => array(
		'sql' => 'SELECT
	job_id,
	app_id,
	source_site,
	title,
	job_url,
	budget_jpy,
	applicants_count,
	tech_tags,
	eq_risk_level,
	colab_win_score,
	bpms_status,
	"memo",
	created_at
FROM
	crawled_jobs',
		'parsed' => true,
		'type' => 'SQLQuery',
		'fieldList' => array( 
			array(
				'sql' => 'job_id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'job_id' 
				),
				'encrypted' => false,
				'columnName' => 'job_id' 
			),
			array(
				'sql' => 'app_id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'app_id' 
				),
				'encrypted' => false,
				'columnName' => 'app_id' 
			),
			array(
				'sql' => 'source_site',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'source_site' 
				),
				'encrypted' => false,
				'columnName' => 'source_site' 
			),
			array(
				'sql' => 'title',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'title' 
				),
				'encrypted' => false,
				'columnName' => 'title' 
			),
			array(
				'sql' => 'job_url',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'job_url' 
				),
				'encrypted' => false,
				'columnName' => 'job_url' 
			),
			array(
				'sql' => 'budget_jpy',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'budget_jpy' 
				),
				'encrypted' => false,
				'columnName' => 'budget_jpy' 
			),
			array(
				'sql' => 'applicants_count',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'applicants_count' 
				),
				'encrypted' => false,
				'columnName' => 'applicants_count' 
			),
			array(
				'sql' => 'tech_tags',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'tech_tags' 
				),
				'encrypted' => false,
				'columnName' => 'tech_tags' 
			),
			array(
				'sql' => 'eq_risk_level',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'eq_risk_level' 
				),
				'encrypted' => false,
				'columnName' => 'eq_risk_level' 
			),
			array(
				'sql' => 'colab_win_score',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'colab_win_score' 
				),
				'encrypted' => false,
				'columnName' => 'colab_win_score' 
			),
			array(
				'sql' => 'bpms_status',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'bpms_status' 
				),
				'encrypted' => false,
				'columnName' => 'bpms_status' 
			),
			array(
				'sql' => '"memo"',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'memo' 
				),
				'encrypted' => false,
				'columnName' => 'memo' 
			),
			array(
				'sql' => 'created_at',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'crawled_jobs',
					'name' => 'created_at' 
				),
				'encrypted' => false,
				'columnName' => 'created_at' 
			) 
		),
		'fromList' => array( 
			array(
				'sql' => 'crawled_jobs',
				'parsed' => true,
				'type' => 'FromListItem',
				'table' => array(
					'sql' => 'crawled_jobs',
					'parsed' => true,
					'type' => 'SQLTable',
					'columns' => array( 
						'job_id',
						'app_id',
						'source_site',
						'title',
						'job_url',
						'budget_jpy',
						'applicants_count',
						'tech_tags',
						'eq_risk_level',
						'colab_win_score',
						'bpms_status',
						'memo',
						'created_at' 
					),
					'name' => 'crawled_jobs' 
				),
				'joinOn' => array(
					'sql' => '',
					'parsed' => false,
					'type' => 'LogicalExpression',
					'contained' => array( 
						 
					),
					'unionType' => 0,
					'column' => null 
				),
				'joinList' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'JoinOn',
					'field1' => array( 
						 
					),
					'field2' => array( 
						 
					) 
				),
				'link' => 0 
			) 
		),
		'where' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'groupBy' => array( 
			 
		),
		'having' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'orderBy' => array( 
			 
		),
		'colsIndex' => array( 
			array(
				'fieldIndex' => 0,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 1,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 2,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 3,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 4,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 5,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 6,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 7,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 8,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 9,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 10,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 11,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 12,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			) 
		),
		'headSql' => 'SELECT',
		'fieldListSql' => 'job_id,
	app_id,
	source_site,
	title,
	job_url,
	budget_jpy,
	applicants_count,
	tech_tags,
	eq_risk_level,
	colab_win_score,
	bpms_status,
	"memo",
	created_at',
		'fromListSql' => 'FROM
	crawled_jobs',
		'orderBySql' => '',
		'tailSql' => '' 
	),
	'originalTable' => 'crawled_jobs',
	'originalPagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'edit' => array( 
			'edit' 
		),
		'view' => array( 
			'view' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'originalPageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'originalDefaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'edit' => 'edit',
		'view' => 'view',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'searchSettings' => array(
		'caseSensitiveSearch' => false,
		'searchableFields' => array( 
			'job_id',
			'app_id',
			'source_site',
			'title',
			'job_url',
			'budget_jpy',
			'applicants_count',
			'tech_tags',
			'eq_risk_level',
			'colab_win_score',
			'bpms_status',
			'memo',
			'created_at' 
		),
		'searchSuggest' => true,
		'highlightSearchResults' => true,
		'hideDataUntilSearch' => false,
		'hideFilterUntilSearch' => false,
		'googleLikeSearchFields' => array( 
			'job_id',
			'app_id',
			'source_site',
			'title',
			'job_url',
			'budget_jpy',
			'applicants_count',
			'tech_tags',
			'eq_risk_level',
			'colab_win_score',
			'bpms_status',
			'memo',
			'created_at' 
		) 
	),
	'connId' => 'conn3',
	'clickActions' => array(
		'row' => array(
			'action' => 'noaction' 
		),
		'fields' => array(
			 
		) 
	),
	'geoCoding' => array(
		'enabled' => false,
		'latField' => '',
		'lonField' => '',
		'addressFields' => array( 
			 
		) 
	),
	'whereTabs' => array( 
		 
	),
	'labels' => array(
		 
	),
	'chartSettings' => array(
		 
	),
	'dataSourceOperations' => array(
		 
	),
	'calendarSettings' => array(
		'categoryColors' => array( 
			 
		) 
	),
	'ganttSettings' => array(
		'categoryColors' => array( 
			 
		) 
	) 
);

global $runnerTableLabels;
if( mlang_getcurrentlang() === 'English' ) {
	$runnerTableLabels['crawled_jobs'] = array(
	'tableCaption' => 'Crawled Jobs',
	'fieldLabels' => array(
		'job_id' => 'Job Id',
		'app_id' => 'App Id',
		'source_site' => 'Source Site',
		'title' => 'Title',
		'job_url' => 'Job Url',
		'budget_jpy' => 'Budget Jpy',
		'applicants_count' => 'Applicants Count',
		'tech_tags' => 'Tech Tags',
		'eq_risk_level' => 'Eq Risk Level',
		'colab_win_score' => 'Colab Win Score',
		'bpms_status' => 'Bpms Status',
		'memo' => 'Memo',
		'created_at' => 'Created At' 
	),
	'fieldTooltips' => array(
		'job_id' => '',
		'app_id' => '',
		'source_site' => '',
		'title' => '',
		'job_url' => '',
		'budget_jpy' => '',
		'applicants_count' => '',
		'tech_tags' => '',
		'eq_risk_level' => '',
		'colab_win_score' => '',
		'bpms_status' => '',
		'memo' => '',
		'created_at' => '' 
	),
	'fieldPlaceholders' => array(
		'job_id' => '',
		'app_id' => '',
		'source_site' => '',
		'title' => '',
		'job_url' => '',
		'budget_jpy' => '',
		'applicants_count' => '',
		'tech_tags' => '',
		'eq_risk_level' => '',
		'colab_win_score' => '',
		'bpms_status' => '',
		'memo' => '',
		'created_at' => '' 
	),
	'pageTitles' => array(
		 
	) 
);
}
?>